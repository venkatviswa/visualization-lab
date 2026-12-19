// Keep the destination under operator control, never under tool caller control.
export function ollama({ model = 'granite-embedding:30m', port = '11434', timeout = 15000 } = {}) {
  if (!/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535) throw new Error('Invalid Ollama port');
  if (!/^[a-z0-9][a-z0-9._:/-]*$/i.test(model) || /cloud/i.test(model)) throw new Error('Use a local model');
  return {
    model,
    async embed(input) {
      const response = await fetch('http://127.0.0.1:' + port + '/api/embed', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, input, truncate: false })
      });
      if (!response.ok) throw new Error('Ollama returned HTTP ' + response.status);
      const data = await response.json();
      if (data.model && data.model !== model && data.model !== model + ':latest')
        throw new Error('Unexpected embedding model');
      return data.embeddings;
    }
  };
}
