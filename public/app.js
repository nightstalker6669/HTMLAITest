const state = {
  user: null,
  forums: [],
  activeForum: null,
  threads: [],
  activeThread: null,
};

const userPanel = document.querySelector('#userPanel');
const forumsList = document.querySelector('#forums');
const threadsPanel = document.querySelector('#threadsPanel');
const threadDetail = document.querySelector('#threadDetail');
const newThreadButton = document.querySelector('#newThreadButton');
const toast = document.querySelector('#toast');

const registerForm = document.querySelector('#registerForm');
const loginForm = document.querySelector('#loginForm');
const mojangForm = document.querySelector('#mojangForm');

const threadComposerTemplate = document.querySelector('#threadComposer');
const replyComposerTemplate = document.querySelector('#replyComposer');

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.message || 'Unexpected server error.';
    throw new Error(message);
  }

  return data;
}

function showToast(message, variant = 'info') {
  toast.textContent = message;
  toast.dataset.variant = variant;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 4000);
}

function formatDate(value) {
  return new Date(value).toLocaleString();
}

function updateUserPanel() {
  userPanel.innerHTML = '';
  if (state.user) {
    const avatar = document.createElement('div');
    avatar.className = 'user-panel__avatar';
    avatar.textContent = state.user.username[0]?.toUpperCase() || '?';

    const name = document.createElement('span');
    name.textContent = state.user.username;

    const logout = document.createElement('button');
    logout.className = 'btn btn--ghost';
    logout.textContent = 'Log out';
    logout.addEventListener('click', async () => {
      try {
        await api('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) });
        state.user = null;
        updateUserPanel();
        toggleAuthForms(true);
        showToast('Logged out successfully.');
        newThreadButton.disabled = true;
        renderReplyComposer();
      } catch (error) {
        showToast(error.message, 'error');
      }
    });

    userPanel.append(avatar, name, logout);
  } else {
    const hint = document.createElement('span');
    hint.textContent = 'You are browsing as a guest';
    userPanel.append(hint);
  }
}

function toggleAuthForms(show) {
  [registerForm, loginForm, mojangForm].forEach((form) => {
    form.style.display = show ? 'flex' : 'none';
  });
  document.querySelector('.oauth-buttons').style.display = show ? 'flex' : 'none';
}

async function loadSession() {
  try {
    const session = await api('/api/auth/session');
    if (session) {
      state.user = session;
      toggleAuthForms(false);
      newThreadButton.disabled = false;
    } else {
      state.user = null;
      toggleAuthForms(true);
      newThreadButton.disabled = true;
    }
  } catch (error) {
    state.user = null;
  }
  updateUserPanel();
  renderReplyComposer();
}

async function loadForums() {
  try {
    const forums = await api('/api/forums');
    state.forums = forums;
    renderForums();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderForums() {
  forumsList.innerHTML = '';
  state.forums.forEach((forum) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = forum.title;
    button.dataset.slug = forum.slug;
    if (state.activeForum?.slug === forum.slug) {
      button.classList.add('is-active');
    }
    button.addEventListener('click', () => selectForum(forum));
    item.appendChild(button);
    forumsList.appendChild(item);
  });
}

async function selectForum(forum) {
  state.activeForum = forum;
  state.activeThread = null;
  renderForums();
  threadDetail.classList.add('hidden');
  threadDetail.innerHTML = '';
  threadsPanel.innerHTML = '<p class="empty-state">Loading threads…</p>';

  try {
    const data = await api(`/api/forums/${forum.slug}/threads`);
    state.threads = data.threads;
    renderThreads();
  } catch (error) {
    threadsPanel.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }

  newThreadButton.disabled = !state.user;
}

function renderThreads() {
  threadsPanel.innerHTML = '';
  if (!state.threads.length) {
    threadsPanel.innerHTML = '<p class="empty-state">No threads yet. Be the first to post!</p>';
    return;
  }

  state.threads.forEach((thread) => {
    const card = document.createElement('article');
    card.className = 'thread-card';
    card.tabIndex = 0;
    card.addEventListener('click', () => loadThread(thread.id));
    card.addEventListener('keypress', (event) => {
      if (event.key === 'Enter') {
        loadThread(thread.id);
      }
    });

    const title = document.createElement('h4');
    title.textContent = thread.title;

    const snippet = document.createElement('p');
    snippet.textContent = thread.body.length > 140 ? `${thread.body.slice(0, 137)}…` : thread.body;

    const meta = document.createElement('div');
    meta.className = 'thread-meta';
    meta.innerHTML = `<span>by ${thread.username}</span><span>${formatDate(thread.updated_at)}</span>`;

    card.append(title, snippet, meta);
    threadsPanel.appendChild(card);
  });
}

async function loadThread(threadId) {
  try {
    const data = await api(`/api/forums/thread/${threadId}`);
    state.activeThread = data.thread;
    renderThreadDetail(data);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderThreadDetail(data) {
  const { thread, replies } = data;
  threadDetail.classList.remove('hidden');
  threadDetail.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'thread-header';
  const title = document.createElement('h3');
  title.textContent = thread.title;
  const meta = document.createElement('div');
  meta.className = 'thread-meta';
  meta.innerHTML = `<span>Posted by ${thread.username}</span><span>${formatDate(thread.created_at)}</span>`;
  header.append(title, meta);

  const body = document.createElement('div');
  body.className = 'thread-body';
  body.textContent = thread.body;

  const repliesContainer = document.createElement('div');
  repliesContainer.className = 'replies';

  if (replies.length) {
    replies.forEach((reply) => {
      const replyEl = document.createElement('article');
      replyEl.className = 'reply';
      replyEl.innerHTML = `
        <div class="reply__meta">
          <span>${reply.username}</span>
          <span>${formatDate(reply.created_at)}</span>
        </div>
        <div class="reply__body">${reply.body.replace(/</g, '&lt;')}</div>
      `;
      repliesContainer.appendChild(replyEl);
    });
  } else {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No replies yet. Start the discussion!';
    repliesContainer.appendChild(empty);
  }

  threadDetail.append(header, body, repliesContainer);
  renderReplyComposer(repliesContainer);
}

function renderReplyComposer(container = threadDetail) {
  const existing = container.querySelector?.('#replyForm');
  if (existing) {
    existing.remove();
  }

  if (!state.user || !state.activeThread) {
    return;
  }

  const replyNode = replyComposerTemplate.content.cloneNode(true);
  const form = replyNode.querySelector('#replyForm');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const body = formData.get('body');
    if (!body.trim()) {
      showToast('Reply cannot be empty.', 'error');
      return;
    }

    try {
      const reply = await api(`/api/forums/thread/${state.activeThread.id}/replies`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      showToast('Reply posted!');
      form.reset();
      await loadThread(state.activeThread.id);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  container.appendChild(form);
}

function openThreadComposer() {
  if (!state.user || !state.activeForum) {
    showToast('Select a forum and sign in to post.', 'error');
    return;
  }

  const composer = threadComposerTemplate.content.cloneNode(true);
  const wrapper = document.createElement('div');
  wrapper.className = 'thread-composer-modal';
  wrapper.appendChild(composer);

  const titleEl = wrapper.querySelector('[data-bind="forum-title"]');
  titleEl.textContent = state.activeForum.title;

  const form = wrapper.querySelector('#threadForm');
  const cancelButton = wrapper.querySelector('[data-action="cancel"]');

  cancelButton.addEventListener('click', () => {
    wrapper.remove();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const title = formData.get('title');
    const body = formData.get('body');

    try {
      const thread = await api(`/api/forums/${state.activeForum.slug}/threads`, {
        method: 'POST',
        body: JSON.stringify({ title, body }),
      });
      showToast('Thread created!');
      wrapper.remove();
      await selectForum(state.activeForum);
      await loadThread(thread.id);
    } catch (error) {
      showToast(error.message, 'error');
    }
  });

  document.body.appendChild(wrapper);
}

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(registerForm);
  const payload = Object.fromEntries(formData.entries());
  try {
    const user = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    state.user = user;
    toggleAuthForms(false);
    newThreadButton.disabled = false;
    updateUserPanel();
    showToast(`Welcome aboard, ${user.username}!`);
  } catch (error) {
    showToast(error.message, 'error');
  }
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  const payload = Object.fromEntries(formData.entries());
  try {
    const user = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    state.user = user;
    toggleAuthForms(false);
    newThreadButton.disabled = false;
    updateUserPanel();
    showToast(`Welcome back, ${user.username}!`);
  } catch (error) {
    showToast(error.message, 'error');
  }
});

mojangForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const formData = new FormData(mojangForm);
  const payload = Object.fromEntries(formData.entries());
  try {
    const user = await api('/api/auth/mojang', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    state.user = user;
    toggleAuthForms(false);
    newThreadButton.disabled = false;
    updateUserPanel();
    showToast('Signed in with Mojang.');
  } catch (error) {
    showToast(error.message, 'error');
  }
});

newThreadButton.addEventListener('click', openThreadComposer);

loadSession();
loadForums();
