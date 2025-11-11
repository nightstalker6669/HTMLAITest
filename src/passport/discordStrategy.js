const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const pool = require('../db');
const config = require('../config');

if (config.discord.clientID && config.discord.clientSecret && config.discord.callbackURL) {
  passport.use(
    new DiscordStrategy(
      {
        clientID: config.discord.clientID,
        clientSecret: config.discord.clientSecret,
        callbackURL: config.discord.callbackURL,
        scope: ['identify', 'email'],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const [users] = await pool.query('SELECT * FROM users WHERE discord_id = :discord_id', { discord_id: profile.id });
          if (users.length) {
            return done(null, users[0]);
          }

          const username = profile.username || profile.displayName || `discord_${profile.id}`;
          const email = profile.email || `${profile.id}@discord.local`;

          const [result] = await pool.query(
            'INSERT INTO users (username, email, password_hash, avatar_url, discord_id) VALUES (:username, :email, :password_hash, :avatar_url, :discord_id)',
            {
              username,
              email,
              password_hash: '',
              avatar_url: profile.avatar ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png` : null,
              discord_id: profile.id,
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
