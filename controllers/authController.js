const bcrypt = require('bcryptjs');
const db = require('../config/db');

const sendEmail = (to, subject, body) => {
    console.log(`\n--- VIRTUAL EMAIL SENT ---`);
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    console.log(`---------------------------\n`);
};

exports.getLogin = (req, res) => {
    res.render('auth/login', { error: null });
};

exports.getRegister = (req, res) => {
    res.render('auth/register', { error: null });
};

exports.postRegister = async (req, res) => {
    const { name, email, password, role } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

        // Log OTP to terminal as requested
        console.log(`\n--- OTP FOR REGISTRATION ---`);
        console.log(`User: ${name} (${email})`);
        console.log(`OTP: ${otp}`);
        console.log(`---------------------------\n`);

        sendEmail(email, 'Welcome to TrustCure - Verify Your Account', `Hello ${name}, your verification OTP is ${otp}.`);

        await db.execute(
            'INSERT INTO users (name, email, password, role, otp, otp_expiry) VALUES (?, ?, ?, ?, ?, ?)',
            [name, email, hashedPassword, role, otp, otpExpiry]
        );

        req.session.tempUser = { email, role };
        res.redirect('/auth/verify-otp');
    } catch (err) {
        console.error(err);
        res.render('auth/register', { error: 'Registration failed. Email might already exist.' });
    }
};

exports.getVerifyOtp = (req, res) => {
    if (!req.session.tempUser) return res.redirect('/auth/register');
    res.render('auth/verify-otp', { error: null });
};

exports.postVerifyOtp = async (req, res) => {
    const { otp } = req.body;
    const { email } = req.session.tempUser;
    try {
        const [users] = await db.execute(
            'SELECT * FROM users WHERE email = ? AND otp = ? AND otp_expiry > NOW()',
            [email, otp]
        );

        if (users.length > 0) {
            const user = users[0];
            await db.execute('UPDATE users SET otp = NULL, otp_expiry = NULL WHERE id = ?', [user.id]);
            
            req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
            delete req.session.tempUser;
            
            // Redirect based on role
            if (user.role === 'patient') res.redirect('/patient/dashboard');
            else if (user.role === 'doctor') res.redirect('/doctor/dashboard');
            else if (user.role === 'lab') res.redirect('/lab/dashboard');
            else res.redirect('/admin/dashboard');
        } else {
            res.render('auth/verify-otp', { error: 'Invalid or expired OTP' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.postLogin = async (req, res) => {
    const { email, password } = req.body;
    try {
        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length > 0) {
            const user = users[0];
            const isMatch = await bcrypt.compare(password, user.password);
            if (isMatch) {
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

                console.log(`\n--- OTP FOR LOGIN ---`);
                console.log(`User: ${user.name} (${email})`);
                console.log(`OTP: ${otp}`);
                console.log(`---------------------\n`);

                sendEmail(email, 'TrustCure Login Verification', `Hello, your login OTP is ${otp}.`);

                await db.execute('UPDATE users SET otp = ?, otp_expiry = ? WHERE id = ?', [otp, otpExpiry, user.id]);
                
                req.session.tempUser = { email, role: user.role };
                res.redirect('/auth/verify-otp');
            } else {
                res.render('auth/login', { error: 'Invalid credentials' });
            }
        } else {
            res.render('auth/login', { error: 'User not found' });
        }
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.logout = (req, res) => {
    req.session.destroy();
    res.redirect('/');
};
