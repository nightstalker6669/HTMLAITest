const passport = require('passport');
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const pool = require('../db');
const config = require('../config');

if (
  config.microsoft.clientID &&
  config.microsoft.clientSecret &&
  config.microsoft.callbackURL
) {
  passport.use(
    new MicrosoftStrategy(
      {
        clientID: config.microsoft.clientID,
        clientSecret: config.microsoft.clientSecret,
        callbackURL: config.microsoft.callbackURL,
        scope: ['user.read'],
        tenant: config.microsoft.tenant,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const microsoftId = profile.id;
          const [users] = await pool.query('SELECT * FROM users WHERE microsoft_id = :microsoft_id', { microsoft_id: microsoftId });
          if (users.length) {
            return done(null, users[0]);
          }

          const username = profile.displayName || profile.emails?.[0]?.value?.split('@')[0] || `microsoft_${microsoftId}`;
          const email = profile.emails?.[0]?.value || `${microsoftId}@microsoft.local`;

          const [result] = await pool.query(
            'INSERT INTO users (username, email, password_hash, microsoft_id) VALUES (:username, :email, :password_hash, :microsoft_id)',
            {
              username,
              email,
              password_hash: '',
              microsoft_id: microsoftId,
            }
          );

          const [rows] = await pool.query('SELECT * FROM users WHERE id = :id', { id: result.insertId });
          return done(null, rows[0]);
        } catch (error) {
          return done(error);
        }
      }
    )
  );
}

module.exports = passport;
