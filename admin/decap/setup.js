window.CMS.init({
  config: {
    load_config_file: false,
    backend: {
      name: 'github',
      repo: 'sigmabet-es/sigmabet-es',
      branch: location.hostname.endsWith('.workers.dev') ? 'codex/cloudflare-migration' : 'main',
      base_url: location.origin,
      auth_endpoint: 'admin/auth/decap',
    },
    locale: 'es',
    media_folder: 'assets/img/uploads',
    public_folder: '/assets/img/uploads',
    collections: [{
      name: 'documentos',
      label: 'Documentación',
      files: [{
        name: 'prepartido',
        label: 'Manual prepartido',
        file: 'docs/prepartido.md',
        fields: [{ label: 'Contenido', name: 'body', widget: 'markdown' }],
      }],
    }],
  },
});
