import { summary } from '../utils/billing.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import mongoose from 'mongoose';


import Invoice from '../models/Invoice.js';
import Complaint from '../models/Complaint.js';
import Notice from '../models/Notice.js';
import { MessMenu } from '../models/Mess.js';
import PGSettings from '../models/PGSettings.js';
import { config } from '../config/env.js';
import { handleControllerError } from '../utils/sanitize.js';

export const getGeminiApiKey = () => {
  if (process.env.REMOTE_AI_ENABLED === 'false') return null;
  const key = process.env.GEMINI_API_KEY || 
              process.env.GOOGLE_GEMINI_API_KEY || 
              process.env.GOOGLE_API_KEY || 
              process.env.GEMINI_KEY || 
              config.geminiApiKey;
  if (!key || key.trim() === '' || key === 'your_google_gemini_api_key_here') {
    return null;
  }
  return key.trim();
};

export const getGenerativeModel = (modelName = 'gemini-1.5-flash') => {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({ model: modelName });
};

// @desc    Contextual Resident AI Chatbot (Live Gemini AI with DB-Aware Context + Knowledge Engine)
// @route   POST /api/ai/chat
// @access  Private
export const chatWithAI = async (req, res) => {
  try {
    const { message } = req.body;
    const user = req.user || { name: 'Resident', role: 'tenant' };

    const currentDay = new Date().toLocaleDateString('en-US', { weekday: 'long',timeZone:process.env.PG_TIMEZONE || 'Asia/Kolkata' });

    // 1. Fetch dynamic PG Settings with safe offline fallbacks
    let pgSettings = {};
    let todayMenu = { breakfast:'Not configured',lunch:'Not configured',snacks:'Not configured',dinner:'Not configured' };
    let activeNotices = [];

    const isDbReady = mongoose.connection.readyState === 1;
    const pgId = req.pgId || user.pgId || null;

    if (isDbReady && pgId) {
      try {
        const dbSettings = await PGSettings.getSettings(pgId);
        if (dbSettings) pgSettings = dbSettings;
        const foundMenu = await MessMenu.findOne({ pgId, day: currentDay });
        if (foundMenu) todayMenu = foundMenu;
        activeNotices = await Notice.find({ pgId, targetRoles: { $in: ['all', user.role] } })
          .sort({ isPinned: -1, createdAt: -1 })
          .limit(3);
      } catch (dbErr) {
        console.warn('AI DB lookup fallback:', dbErr.message);
      }
    }

    // 2. Fetch intent-based database context with strict role & PG authorization
    const qLower = (message || '').toLowerCase();
    let rentDue = null;
    let openTickets = null;
    const rentQuestion = /\b(rent|dues?|invoice\w*|bills?|pay\w*|fees?|balance)\b/i.test(qLower);
    const ticketQuestion = /complaint|repair|issue|maintenance|ticket/i.test(qLower);
    if (isDbReady && pgId && user.role === 'tenant' && user._id) {
      try {
        const [rentAgg, openCount] = await Promise.all([
          rentQuestion ? Invoice.aggregate([{ $match: { pgId: new mongoose.Types.ObjectId(pgId), tenantId: user._id } }, ...summary]) : Promise.resolve(null),
          ticketQuestion ? Complaint.countDocuments({ pgId, tenantId: user._id, status: { $nin: ['resolved', 'closed'] } }) : Promise.resolve(null)
        ]);
        if (rentAgg) rentDue = rentAgg[0]?.dues ?? 0;
        if (openCount !== null) openTickets = openCount;
      } catch (dbErr) {
        console.warn('AI intent lookup fallback:', dbErr.message);
      }
    }

    // 3. Build System Prompt with real database facts & PG policies
    const policeContact = pgSettings.emergencyContacts?.police || '100';
    const ambulanceContact = pgSettings.emergencyContacts?.ambulance || '108';
    const wardenContact = pgSettings.emergencyContacts?.wardenPhone || 'Not configured';
    const hospitalContact = pgSettings.emergencyContacts?.nearestHospital || 'Not configured';
    const wifiSsid = pgSettings.wifiSsid || 'Not configured';
    const wifiDetails = pgSettings.wifiDetails || 'Not configured';

    // Account and property questions stay local. General queries carry no stored chat or records.
    const localOnly = rentQuestion || ticketQuestion ||
      /menu|mess|snacks?|food|lunch|dinner|breakfast|meal|\beat\b|room|vacan|bed|gate|curfew|visitor|timing|wifi|wi-fi|internet|network|hospital|doctor|emergency|warden|police|notice|announcement|parcel|courier|delivery|amazon|hostel|availability|password|phone|address|@|\d{7,}/i.test(qLower);
    const apiKey = getGeminiApiKey();
    if (apiKey && !localOnly) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const candidateModels = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];

        const fullPrompt = 'Answer this general question. You have no access to property records. ' + message;

        for (const modelName of candidateModels) {
          try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(fullPrompt);
            const reply = result?.response?.text();

            if (reply && reply.trim()) {
              return res.json({
                success: true,
                mode: 'gemini-live',
                reply: reply.trim()
              });
            }
          } catch (modelErr) {
            console.warn(`Gemini model ${modelName} call error:`, modelErr.message);
          }
        }
      } catch (geminiError) {
        console.warn('Gemini AI execution error:', geminiError.message);
      }
    }

    // 5. Fallback Engine (Answers hostel questions from DB facts, or notifies if open AI key is missing)
    let reply = '';
    if (/notice|announcement/.test(qLower)) {
      reply = activeNotices.map(n=>n.title + ': ' + n.content).join('\n') || 'No announcements available.';
    } else if (qLower.includes('menu') || qLower.includes('food') || qLower.includes('lunch') || qLower.includes('dinner') || qLower.includes('breakfast') || qLower.includes('meal') || /\beat\b/.test(qLower)) {
      reply = `🍽️ **Today's (${currentDay}) Mess Timetable**:
• 🌅 **Breakfast**: ${todayMenu.breakfast}
• ☀️ **Lunch**: ${todayMenu.lunch}
• ☕ **Evening Snacks**: ${todayMenu.snacks}
• 🌙 **Dinner**: ${todayMenu.dinner} ${todayMenu.specialNote ? `(*${todayMenu.specialNote}*)` : ''}

*(You can toggle meal attendance on the Mess tab if skipping any meal).*`;
    } else if (rentQuestion) {
      if (user.role === 'tenant') {
        reply = rentDue === null ? 'I could not verify your rent balance. Check Invoices for the latest statement.'
          : 'Your outstanding rent is ₹' + rentDue.toLocaleString('en-IN') + '. See Invoices for payment history.';
      } else {
        reply = `💳 **Hostel Rent Overview**: Check the **Invoices** tab for detailed financial breakdown and payment receipts.`;
      }
    } else if (qLower.includes('room') || qLower.includes('vacant') || qLower.includes('bed') || qLower.includes('availability')) {
      reply = `🛏️ **Room Availability**: Check the **Rooms** tab for real-time bed vacancies.`;
    } else if (ticketQuestion) {
      if (user.role === 'tenant') {
        reply = openTickets === null ? 'Check Complaints for your current tickets.' : 'Open complaints: ' + openTickets;
      } else {
        reply = `🔧 **Maintenance Overview**: Check the **Complaints** hub to assign staff and view active repairs.`;
      }
    } else if (qLower.includes('gate') || qLower.includes('curfew') || qLower.includes('timing') || qLower.includes('visitor') || qLower.includes('hour') || qLower.includes('time')) {
      reply = `🚪 **Hostel Timings & Policies**:
• Main Gate Opens: **${pgSettings.gateOpeningTime || '06:00 AM'}** | Closes: **${pgSettings.gateClosingTime || '10:30 PM'}**
• Visiting Hours: **${pgSettings.visitingHoursStart || '10:00 AM'} to ${pgSettings.visitingHoursEnd || '08:00 PM'}**
• Silent Hours: **${pgSettings.silentHoursStart || '11:00 PM'} to ${pgSettings.silentHoursEnd || '06:00 AM'}**
• All visitors must register at the security gate upon arrival.`;
    } else if (qLower.includes('wifi') || qLower.includes('internet') || qLower.includes('network')) {
      reply = `📶 **Wi-Fi Network Information**:
• Network SSID: \`${wifiSsid}\`
• Details: ${wifiDetails}`;
    } else if (qLower.includes('emergency') || qLower.includes('hospital') || qLower.includes('police') || qLower.includes('doctor') || qLower.includes('warden')) {
      reply = `🚨 **Emergency Contacts**:
• Ambulance: **${ambulanceContact}**
• Police: **${policeContact}**
• Warden Hotline: **${wardenContact}**
• Nearest Hospital: **${hospitalContact}**`;
    } else if (qLower.includes('parcel') || qLower.includes('courier') || qLower.includes('amazon') || qLower.includes('delivery')) {
      reply = `📦 **Courier & Parcel Delivery Policy**:
• All courier deliveries must be received at the security reception desk.
• Please ensure packages have your **Name** and **Room Number** clearly written.`;
    } else {
      reply = `Hello **${user.name}**! 👋 I am your ${pgSettings.hostelName || 'Hostel'} Smart Assistant.

General AI answers are unavailable. I can still help with these local services:

• 🍽️ *"What is today's mess menu?"*
• 💳 *"Do I have any pending rent dues?"*
• 🛏️ *"Which rooms are vacant?"*
• 🔧 *"What is the status of my complaints?"*
• 🚪 *"What are the hostel gate timings?"*
• 📶 *"How do I connect to WiFi?"*
• 🚨 *"Emergency contact numbers"*`;
    }

    return res.json({
      success: true,
      reply
    });
  } catch (error) {
    console.error('AI Chat Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'AI Assistant encountered an issue. Please try again in a moment.'
    });
  }
};

// @desc    Auto Complaint Classifier & Priority Tagger (Live Gemini AI + Fallback)
// @route   POST /api/ai/classify-complaint
// @access  Private
export const classifyComplaint = async (req, res) => {
  try {
    const { title, description } = req.body;
    const apiKey = getGeminiApiKey();

    if (apiKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const prompt = `You are an expert facilities maintenance coordinator for a PG hostel.
Analyze this maintenance complaint:
Title: "${title || ''}"
Description: "${description || ''}"

Classify into strict JSON format with these exact keys:
{
  "category": "electrical" | "plumbing" | "internet" | "cleaning" | "security" | "other",
  "priority": "low" | "medium" | "high" | "urgent",
  "suggestedStaff": "Electrician" | "Plumber" | "Network Support" | "Housekeeping Staff" | "Security Head & Warden" | "Caretaker",
  "estimatedResolutionHours": integer number of hours (e.g. 1, 2, 4, 8),
  "analysisSummary": "A concise one-sentence summary of the root problem and safety risk.",
  "confidenceScore": "e.g. 98%"
}

Return ONLY raw valid JSON without markdown code blocks.`;

        const result = await model.generateContent(prompt);
        let rawText = result.response.text().trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(rawText);
        const validCategories = ['electrical', 'plumbing', 'internet', 'cleaning', 'security', 'carpentry', 'appliance', 'other'];
        const validPriorities = ['low', 'medium', 'high', 'urgent'];
        const category = validCategories.includes(parsed.category) ? parsed.category : 'other';
        const priority = validPriorities.includes(parsed.priority) ? parsed.priority : 'medium';
        const hours = Number.isInteger(parsed.estimatedResolutionHours)
          ? Math.min(168, Math.max(1, parsed.estimatedResolutionHours))
          : 4;

        return res.json({
          success: true,
          data: {
            category,
            priority,
            suggestedStaff: typeof parsed.suggestedStaff === 'string' ? parsed.suggestedStaff.slice(0, 80) : 'Caretaker',
            estimatedResolutionHours: hours,
            analysisSummary: typeof parsed.analysisSummary === 'string' ? parsed.analysisSummary.slice(0, 300) : 'Analyzed via Gemini AI.',
            confidenceScore: typeof parsed.confidenceScore === 'string' ? parsed.confidenceScore.slice(0, 16) : 'AI-assisted'
          }
        });
      } catch (geminiErr) {
        console.warn('Gemini complaint classifier fallback:', geminiErr.message);
      }
    }

    // Rule-Based Classification Engine Fallback (word-boundary matched)
    const text = ((title || '') + ' ' + description).toLowerCase();
    let category = 'other';
    let priority = 'medium';
    let suggestedStaff = 'Caretaker';
    let estimatedResolutionHours = 4;
    let analysisSummary = 'General hostel maintenance request.';

    if (/\b(spark\w*|shock\w*|fire|geyser|switch\w*|mcb|light\w*|bulb|fan|ac|power|socket|wiring)\b/.test(text)) {
      category = 'electrical';
      suggestedStaff = 'Electrician';
      if (/\b(spark\w*|shock\w*|fire|smoke)\b/.test(text)) {
        priority = 'urgent';
        estimatedResolutionHours = 1;
        analysisSummary = 'High-risk electrical hazard detected. Immediate inspection required.';
      } else {
        priority = 'high';
        estimatedResolutionHours = 3;
        analysisSummary = 'Electrical appliance or socket repair request.';
      }
    } else if (/\b(leak\w*|tap|pipe|water|flush|drain\w*|clog\w*|toilet|sink|shower)\b/.test(text)) {
      category = 'plumbing';
      suggestedStaff = 'Plumber';
      if (/\b(flood\w*|burst)\b/.test(text)) {
        priority = 'urgent';
        estimatedResolutionHours = 1;
        analysisSummary = 'Severe plumbing leak/overflow reported. Urgent water shut-off needed.';
      } else {
        priority = 'medium';
        estimatedResolutionHours = 4;
        analysisSummary = 'Routine sanitary or tap leakage repair.';
      }
    } else if (/\b(wifi|wi-fi|internet|router|network|bandwidth|broadband)\b/.test(text)) {
      category = 'internet';
      priority = 'medium';
      suggestedStaff = 'Network Support';
      estimatedResolutionHours = 2;
      analysisSummary = 'Internet connectivity or bandwidth troubleshooting.';
    } else if (/\b(clean\w*|dust\w*|trash|garbage|sweep\w*|mop\w*)\b/.test(text)) {
      category = 'cleaning';
      priority = 'low';
      suggestedStaff = 'Housekeeping Staff';
      estimatedResolutionHours = 6;
      analysisSummary = 'Housekeeping and sanitation request.';
    } else if (/\b(theft|stolen|lock\w*|fight\w*|intruder|key\w*|security)\b/.test(text)) {
      category = 'security';
      priority = 'urgent';
      suggestedStaff = 'Security Head & Warden';
      estimatedResolutionHours = 1;
      analysisSummary = 'Security alert requiring immediate intervention.';
    } else if (/\b(door|window|hinge|cupboard|wardrobe|table|chair|bed frame|wood)\b/.test(text)) {
      category = 'carpentry';
      priority = 'medium';
      suggestedStaff = 'Carpenter';
      estimatedResolutionHours = 6;
      analysisSummary = 'Furniture or fixture carpentry repair request.';
    } else if (/\b(fridge|refrigerator|washing machine|microwave|cooler|iron)\b/.test(text)) {
      category = 'appliance';
      priority = 'medium';
      suggestedStaff = 'Appliance Technician';
      estimatedResolutionHours = 6;
      analysisSummary = 'Shared or room appliance servicing request.';
    }

    return res.json({
      success: true,
      data: {
        category,
        priority,
        suggestedStaff,
        estimatedResolutionHours,
        analysisSummary,
        source: 'rule-based'
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to classify complaint');
  }
};

// @desc    Smart Rent Reminder & Notice Composer (Live Gemini AI + Fallback)
// @route   POST /api/ai/compose-reminder
// @access  Private (Admin & Staff)
export const composeRentReminder = async (req, res) => {
  try {
    const { tenantName, roomNumber, amount, month, dueDate } = req.body;
    const pgSettings = req.pgId ? await PGSettings.getSettings(req.pgId) : {};

    const formattedAmount = amount !== undefined && amount !== null ? Number(amount).toLocaleString('en-IN') : '[Amount]';
    const parsedDueDate = dueDate ? new Date(dueDate) : null;
    const formattedDueDate = parsedDueDate && !Number.isNaN(parsedDueDate.getTime())
      ? parsedDueDate.toLocaleDateString('en-IN', { timeZone: process.env.PG_TIMEZONE || 'Asia/Kolkata' })
      : '[Due Date]';
    const formattedRoom = roomNumber ? `Room #${roomNumber}` : '[Room Number]';

    const apiKey = getGeminiApiKey();
    if (apiKey) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

        const prompt = `You are the executive manager for "${pgSettings.hostelName || 'My PG Manager'}".
Write a polite, professional rent reminder for:
- Resident: [RESIDENT]
- Room: [ROOM]
- Month: [MONTH]
- Outstanding Rent: [AMOUNT]
- Due Date: [DUEDATE]

Return JSON with exact keys:
{
  "subject": "Clear email subject line",
  "message": "Polite email body with payment breakdown, UPI/Portal payment steps, and contact info.",
  "smsText": "Short 1-2 sentence SMS notification under 160 characters."
}

Return ONLY raw valid JSON without markdown code fences.`;

        const result = await model.generateContent(prompt);
        let rawText = result.response.text().trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(rawText);
        const replaceMap = {
          '[RESIDENT]': () => tenantName || 'Resident',
          '[ROOM]': () => formattedRoom,
          '[MONTH]': () => month || 'Current Month',
          '[AMOUNT]': () => '₹' + formattedAmount,
          '[DUEDATE]': () => formattedDueDate
        };
        for (const key of ['subject', 'message', 'smsText']) {
          if (typeof parsed[key] === 'string') {
            parsed[key] = parsed[key].replace(
              /\[RESIDENT\]|\[ROOM\]|\[MONTH\]|\[AMOUNT\]|\[DUEDATE\]/g,
              (token) => replaceMap[token]()
            );
          }
        }

        return res.json({
          success: true,
          data: {
            subject: (typeof parsed.subject === 'string' ? parsed.subject : `Rent Reminder: ${month || 'Current Month'} (${formattedRoom})`).slice(0, 200),
            message: (typeof parsed.message === 'string' ? parsed.message : '').slice(0, 3000),
            smsText: (typeof parsed.smsText === 'string' ? parsed.smsText : `Reminder: Rent of ₹${formattedAmount} for ${month || 'this month'} is due on ${formattedDueDate}. Please pay via resident portal.`).slice(0, 240)
          }
        });
      } catch (geminiErr) {
        console.warn('Gemini compose reminder fallback:', geminiErr.message);
      }
    }

    // Template Fallback
    const message = `Dear ${tenantName || 'Resident'},

This is a friendly reminder regarding your monthly accommodation fee for ${month || 'this month'} at ${pgSettings.hostelName || 'the PG'} (${formattedRoom}).

• Total Amount Payable: ₹${formattedAmount}
• Due Date: ${formattedDueDate}
• Payment Modes: UPI, Net Banking, or Direct Desk Payment

Please complete your payment on the resident portal to avoid late fees. Instant official receipts are generated upon payment.

Thank you for your cooperation!
Best regards,
${pgSettings.hostelName || 'Management'}`;

    return res.json({
      success: true,
      data: {
        subject: `Rent Payment Reminder: ${month || 'Current Month'} (${formattedRoom})`,
        message,
        smsText: `Dear ${tenantName || 'Resident'}, reminder: PG rent of ₹${formattedAmount} for ${month || 'this month'} is due on ${formattedDueDate}. Please pay via resident portal.`
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to compose rent reminder');
  }
};