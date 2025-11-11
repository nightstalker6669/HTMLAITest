const express = require('express');
const pool = require('../db');
const { ensureAuthenticated } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [forums] = await pool.query(
      'SELECT id, slug, title, description FROM forums ORDER BY display_order ASC, title ASC'
    );
    res.json(forums);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load forums.' });
  }
});

router.get('/:slug/threads', async (req, res) => {
  const { slug } = req.params;
  try {
    const [[forum]] = await pool.query('SELECT * FROM forums WHERE slug = :slug LIMIT 1', { slug });
    if (!forum) {
      return res.status(404).json({ message: 'Forum not found.' });
    }
    const [threads] = await pool.query(
      `SELECT t.id, t.title, t.body, t.created_at, t.updated_at, u.username
       FROM threads t
       JOIN users u ON t.user_id = u.id
       WHERE t.forum_id = :forum_id
       ORDER BY t.updated_at DESC`,
      { forum_id: forum.id }
    );
    res.json({ forum, threads });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load threads.' });
  }
});

router.post('/:slug/threads', ensureAuthenticated, async (req, res) => {
  const { slug } = req.params;
  const { title, body } = req.body;
  if (!title || !body) {
    return res.status(400).json({ message: 'Title and body are required.' });
  }

  try {
    const [[forum]] = await pool.query('SELECT * FROM forums WHERE slug = :slug LIMIT 1', { slug });
    if (!forum) {
      return res.status(404).json({ message: 'Forum not found.' });
    }

    const [result] = await pool.query(
      'INSERT INTO threads (forum_id, user_id, title, body) VALUES (:forum_id, :user_id, :title, :body)',
      {
        forum_id: forum.id,
        user_id: req.user.id,
        title,
        body,
      }
    );

    const [rows] = await pool.query(
      `SELECT t.id, t.title, t.body, t.created_at, t.updated_at, u.username
       FROM threads t
       JOIN users u ON t.user_id = u.id
       WHERE t.id = :id`,
      { id: result.insertId }
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create thread.' });
  }
});

router.get('/thread/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [[thread]] = await pool.query(
      `SELECT t.id, t.title, t.body, t.created_at, t.updated_at, f.slug, f.title AS forum_title, u.username
       FROM threads t
       JOIN forums f ON t.forum_id = f.id
       JOIN users u ON t.user_id = u.id
       WHERE t.id = :id`,
      { id }
    );
    if (!thread) {
      return res.status(404).json({ message: 'Thread not found.' });
    }

    const [replies] = await pool.query(
      `SELECT r.id, r.body, r.created_at, r.updated_at, u.username
       FROM replies r
       JOIN users u ON r.user_id = u.id
       WHERE r.thread_id = :thread_id
       ORDER BY r.created_at ASC`,
      { thread_id: id }
    );

    res.json({ thread, replies });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load thread.' });
  }
});

router.post('/thread/:id/replies', ensureAuthenticated, async (req, res) => {
  const { id } = req.params;
  const { body } = req.body;
  if (!body) {
    return res.status(400).json({ message: 'Reply body is required.' });
  }

  try {
    const [[thread]] = await pool.query('SELECT * FROM threads WHERE id = :id', { id });
    if (!thread) {
      return res.status(404).json({ message: 'Thread not found.' });
    }

    const [result] = await pool.query(
      'INSERT INTO replies (thread_id, user_id, body) VALUES (:thread_id, :user_id, :body)',
      {
        thread_id: id,
        user_id: req.user.id,
        body,
      }
    );

    const [rows] = await pool.query(
      `SELECT r.id, r.body, r.created_at, r.updated_at, u.username
       FROM replies r
       JOIN users u ON r.user_id = u.id
       WHERE r.id = :id`,
      { id: result.insertId }
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Failed to post reply.' });
  }
});

module.exports = router;
