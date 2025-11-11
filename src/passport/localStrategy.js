const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const pool = require('../db');

passport.use(
  new LocalStrategy({ usernameField: 'username', passwordField: 'password' }, async (username, password, done) => {
    try {
      const [rows] = await pool.query('SELECT * FROM users WHERE username = :username OR email = :username LIMIT 1', { username });
      if (!rows.length) {
        return done(null, false, { message: 'Invalid username or password.' });
      }
      const user = rows[0];
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        return done(null, false, { message: 'Invalid username or password.' });
      }
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  })
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const [rows] = await pool.query('SELECT id, username, email, avatar_url, discord_id, microsoft_id, mojang_id, created_at FROM users WHERE id = :id', { id });
    if (!rows.length) {
      return done(null, false);
    }
    done(null, rows[0]);
  } catch (error) {
    done(error);
  }
});

module.exports = passport;
