const crypto = require('crypto');
// Compute hash for admin password
const hash = crypto.createHash('sha256').update('wxyz0987').digest('hex');
console.log('Admin password hash:', hash);
