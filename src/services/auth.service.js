const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const { isEmail, isIsoDate, isNonEmptyString } = require('../middleware/validate');

const SALT_ROUNDS = 10;
const MIN_AGE_YEARS = 15; // same rule as the CHECK on users.date_of_birth

// Login compares against this hash when the email is unknown, so a wrong email
// takes as long as a wrong password and response times don't reveal which
// emails are registered. No real password matches it.
const DUMMY_HASH = bcrypt.hashSync('no-user-has-this-password', SALT_ROUNDS);

// Columns that are safe to send back. password_hash is never returned.
const PUBLIC_USER_COLUMNS = `user_id, email, full_name, phone, date_of_birth::text AS date_of_birth,
  role, is_university_member, created_at`;

function isOldEnough(isoDate) {
  const cutoff = new Date();
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - MIN_AGE_YEARS);
  return new Date(`${isoDate}T00:00:00Z`) <= cutoff;
}

function validateRegistration({ email, password, full_name, phone, date_of_birth }) {
  const errors = [];
  if (!isEmail(email)) errors.push('email must be a valid email address');
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    errors.push('password must be 8 to 72 characters'); // bcrypt only uses the first 72 bytes
  }
  if (!isNonEmptyString(full_name, 100)) errors.push('full_name must be 1 to 100 characters');
  if (phone !== undefined && phone !== null && !isNonEmptyString(phone, 20)) {
    errors.push('phone must be at most 20 characters');
  }
  if (!isIsoDate(date_of_birth)) errors.push('date_of_birth must be a date in YYYY-MM-DD format');
  else if (!isOldEnough(date_of_birth)) errors.push(`you must be at least ${MIN_AGE_YEARS} years old`);
  if (errors.length) throw new HttpError(400, 'Invalid registration data', errors);
}

// Creates the user plus their wallet and settings rows in one transaction:
// either all three exist afterwards, or none of them do.
async function register(body) {
  validateRegistration(body);
  const email = body.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(body.password, SALT_ROUNDS);
  // University Email Login: GIU addresses get the student discount.
  const isUniversityMember = email.endsWith('@giu-uni.de');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name, phone, date_of_birth, is_university_member)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${PUBLIC_USER_COLUMNS}`,
      [email, passwordHash, body.full_name.trim(), body.phone ? body.phone.trim() : null,
        body.date_of_birth, isUniversityMember],
    );
    const user = rows[0];
    await client.query('INSERT INTO wallets (user_id) VALUES ($1)', [user.user_id]);
    await client.query('INSERT INTO user_settings (user_id) VALUES ($1)', [user.user_id]);
    await client.query('COMMIT');
    return user;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505' && err.constraint === 'users_email_key') {
      throw new HttpError(409, 'Email is already registered');
    }
    throw err;
  } finally {
    client.release();
  }
}

// Same message for "no such email" and "wrong password" so attackers cannot
// find out which emails are registered.
async function login({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'email and password must be strings');
  }
  const { rows } = await pool.query(
    `SELECT user_id, email, full_name, role, password_hash, is_active, deleted_at
     FROM users WHERE email = $1`,
    [email.trim().toLowerCase()],
  );
  const user = rows[0];
  // Always run bcrypt (see DUMMY_HASH) so unknown emails are not answered faster.
  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !passwordOk || !user.is_active || user.deleted_at) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const token = jwt.sign(
    { sub: user.user_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '2h' },
  );
  return {
    token,
    user: { user_id: user.user_id, email: user.email, full_name: user.full_name, role: user.role },
  };
}

module.exports = { register, login, PUBLIC_USER_COLUMNS };
