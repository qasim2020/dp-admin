// Shared settings for every CKEditor in the admin. Loaded right after ckeditor.js.
(function () {
  if (typeof ClassicEditor === 'undefined') return;

  // Sends pictures inserted in a text to the server, which stores them and returns their address.
  class ImageUploadAdapter {
    constructor(loader) {
      this.loader = loader;
      this.controller = new AbortController();
    }

    async upload() {
      const body = new FormData();
      body.append('image', await this.loader.file);
      const response = await fetch('/upload-editor-image', {
        method: 'POST',
        body,
        signal: this.controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) throw data.error || 'The image could not be uploaded.';
      return { default: data.url };
    }

    abort() {
      this.controller.abort();
    }
  }

  function imageUploads(editor) {
    editor.plugins.get('FileRepository').createUploadAdapter = (loader) => new ImageUploadAdapter(loader);
  }

  ClassicEditor.defaultConfig = {
    ...ClassicEditor.defaultConfig,
    extraPlugins: [imageUploads],
    // "forms.gle/abc" becomes a working link. Without this it would point to a page on our own site.
    link: { defaultProtocol: 'https://' },
    mediaEmbed: {
      // Saves the player itself, so the website can show it
      previewsInData: true,
      // These have no player to save, so they would be invisible on the website
      removeProviders: ['instagram', 'twitter', 'googleMaps', 'flickr', 'facebook'],
    },
  };

  // The editor's small boxes (link, image and table menus) sit outside the pop-up window.
  // Without this the pop-up takes the cursor back, so nothing can be typed in them.
  document.addEventListener('focusin', (event) => {
    if (event.target.closest?.('.ck-body-wrapper')) event.stopImmediatePropagation();
  }, true);
})();
