const express = require('express');
const bcrypt = require('bcrypt');
const passport = require('../passport/localStrategy');
require('../passport/discordStrategy');
require('../passport/microsoftStrategy');
const pool = require('../db');
const config = require('../config');
const { authenticateWithMojang } = require('../services/mojangAuth');

const router = express.Router();

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Username, email, and password are required.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES (:username, :email, :password_hash)',
      { username, email, password_hash: hashedPassword }
    );
    const [rows] = await pool.query('SELECT id, username, email, avatar_url, created_at FROM users WHERE id = :id', {
      id: result.insertId,
    });
    req.login(rows[0], (err) => {
      if (err) {
        return res.status(500).json({ message: 'Registration succeeded but login failed.' });
      }
      return res.status(201).json(rows[0]);
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Username or email already exists.' });
    }
    return res.status(500).json({ message: 'Failed to register user.' });
  }
});

router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      return res.status(401).json({ message: info?.message || 'Invalid credentials.' });
    }
    req.logIn(user, (loginErr) => {
      if (loginErr) {
        return next(loginErr);
      }
      return res.json({ id: user.id, username: user.username, email: user.email, avatar_url: user.avatar_url });
    });
  })(req, res, next);
});

router.post('/logout', (req, res) => {
  req.logout(() => {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.json({ message: 'Logged out successfully.' });
    });
  });
});

router.get('/session', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return res.json(req.user);
  }
  return res.status(204).end();
});

router.post('/mojang', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Mojang username and password are required.' });
  }

  try {
    const data = await authenticateWithMojang(username, password);
    const mojangId = data?.selectedProfile?.id;
    if (!mojangId) {
      return res.status(400).json({ message: 'Unable to determine Mojang profile.' });
    }

    const [existing] = await pool.query('SELECT * FROM users WHERE mojang_id = :mojang_id', { mojang_id: mojangId });
    let user;
    if (existing.length) {
      user = existing[0];
    } else {
      const newUsername = data?.selectedProfile?.name || `mojang_${mojangId}`;
      const [result] = await pool.query(
        'INSERT INTO users (username, email, password_hash, mojang_id) VALUES (:username, :email, :password_hash, :mojang_id)',
        {
          username: newUsername,
          email: `${mojangId}@mojang.local`,
          password_hash: '',
          mojang_id: mojangId,
        }
      );
      const [rows] = await pool.query('SELECT * FROM users WHERE id = :id', { id: result.insertId });
      user = rows[0];
    }

    req.logIn(user, (err) => {
      if (err) {
        return res.status(500).json({ message: 'Authenticated with Mojang but failed to start session.' });
      }
      return res.json({ id: user.id, username: user.username, mojang_id: user.mojang_id });
    });
  } catch (error) {
    return res.status(401).json({ message: error.message || 'Failed to authenticate with Mojang.' });
  }
});

if (config.discord.clientID) {
  router.get('/discord', passport.authenticate('discord'));
  router.get(
    '/discord/callback',
    passport.authenticate('discord', { failureRedirect: '/?auth=discord-failed' }),
    (req, res) => {
      res.redirect('/?auth=discord-success');
    }
  );
}

if (config.microsoft.clientID) {
  router.get('/microsoft', passport.authenticate('microsoft'));
  router.get(
    '/microsoft/callback',
    passport.authenticate('microsoft', { failureRedirect: '/?auth=microsoft-failed' }),
    (req, res) => {
      res.redirect('/?auth=microsoft-success');
    }
  );
}

module.exports = router;
