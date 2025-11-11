const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

async function authenticateWithMojang(username, password) {
  const payload = {
    agent: {
      name: 'Minecraft',
      version: 1,
    },
    username,
    password,
  };

  const response = await fetch('https://authserver.mojang.com/authenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ errorMessage: 'Unknown error' }));
    throw new Error(error.errorMessage || 'Failed to authenticate with Mojang');
  }

  return response.json();
}

module.exports = {
  authenticateWithMojang,
};
