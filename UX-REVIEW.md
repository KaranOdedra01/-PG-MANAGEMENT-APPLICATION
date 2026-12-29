# StayDesk design review

The scores measure coverage of this checklist. A visual preference score needs feedback from residents and operators.

## Research

Pass one covered seven decisions. Pass two filled three gaps and brought design brief coverage to 10/10.

1. [RentOk](https://rentok.com/) connects beds, dues and the daily resident experience. Show those jobs on the first screen.
2. [Innago](https://innago.com/) shows the product alongside a clear entry point. Offer owners and residents distinct routes and an interactive example without customer data.
3. The existing site repeats multi-PG explanations and sample credentials. Keep the PG code in one short help answer and next to the field where it is needed.
4. Use a distinctive local visual identity. A drawn apartment with balconies, laundry, a rooftop water tank and a bike ties the public site to the workspace.
5. [Linear's interface review](https://linear.app/now/how-we-redesigned-the-linear-ui) treats navigation and panel hierarchy together. Separate a dark rail from work surfaces and repeat the same title, action and card rhythm across roles.
6. Use [WCAG contrast and non-colour cues](https://www.w3.org/TR/wcag/#contrast-minimum). Test text against both themes, use icons and labels alongside status colours, and preserve visible focus.
7. Reduce scan time. Keep occupancy, revenue, outstanding rent and tickets ahead of historical charts. Use tabular figures and links to the underlying records.
8. [Small screen layout](https://design-system.service.gov.uk/styles/layout/) and [tables](https://design-system.service.gov.uk/components/table/) inform stacked mobile reading order and tabular comparisons. Check forms at 320px, phone, tablet and desktop widths.
9. [Pause, Stop, Hide](https://www.w3.org/WAI/WCAG20/Understanding/pause-stop-hide.html) and [rendering performance](https://web.dev/articles/rendering-performance) inform pausable ambient motion and transform-based reveals. Respect reduced motion, including for keyboard navigation.
10. [LCP guidance](https://web.dev/articles/optimize-lcp) favours early discovery of important content. Keep the hero inline. Defer workspace dependencies and avoid new animation libraries, third-party fonts or video. Compare the production build with the original 539.00 KB entry and 20.94 KB landing chunk.

## Implementation checks

Check the two entry paths, role preview, help content, visual identity, navigation, contrast, real role dashboards, mobile overflow, motion controls and bundle size. Inspect actual renders and repeat checks after fixes.

## Local results

- First review, 8/10. Small screens needed more space for the animation control. Financial animation briefly misrepresented balances, including a visible bar for zero expenses.
- Second review, 9/10. Room and invoice filter groups clipped at 320px. The dark theme switch also exposed a low-contrast intermediate state on the resident link.
- Final local checklist, 10/10. The filters now wrap, the animation can be paused and honours reduced motion, and figures render at their actual values. Six hero text/background combinations passed the 4.5 threshold in both themes. This measures selected text pairs, not full WCAG conformance.
- In Chrome the public pages passed at 320, 390, 768 and 1366px. The system suite covered 21 combinations of roles and pages, including checks at 1024px for the workspace. Receipts, reports and CSV downloads passed against a disposable database.
- The Vite entry went from 539.00 to 311.64 KB before compression (176.81 to 102.39 KB gzip). Some code now loads on authenticated routes. This does not measure end-to-end latency.

Run npm run test:system after installing all three lockfiles. Use node system-check.mjs --browser --capture after building to inspect screenshots with disposable test data in the parent directory.
