import {backup} from './backup-windows.js';
try { console.log('Encrypted backup verified',await backup()); }
catch(error) {
  console.error('Backup failed',error.code || error.name);
  process.exitCode=1;
}
