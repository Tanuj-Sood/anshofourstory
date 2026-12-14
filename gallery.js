(() => {
  'use strict';

  const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyoeRyjp3fwyiSUPhMU4YcDRXo6SamagXn7HryZCHW05ZkfQKTCyHmnVATpQEIkNSgJ6Q/exec';
  const form = document.getElementById('gallery-upload-form');
  const picker = document.getElementById('gallery-file-picker');
  const cameraPicker = document.getElementById('gallery-camera-picker');
  const status = document.getElementById('gallery-status');
  const submitButton = document.getElementById('gallery-submit');
  const selectedPanel = document.getElementById('gallery-selected');
  const previewList = document.getElementById('gallery-preview-list');
  const grid = document.getElementById('gallery-grid');
  const loadStatus = document.getElementById('gallery-load-status');
  const lightbox = document.getElementById('gallery-lightbox');
  const lightboxImage = document.getElementById('gallery-lightbox-image');
  const lightboxDownload = document.getElementById('gallery-lightbox-download');
  lightboxImage.addEventListener('error', () => {
    if (lightboxImage.dataset.fallbackTried === 'true') return;
    lightboxImage.dataset.fallbackTried = 'true';
    const id = lightboxImage.dataset.driveFileId;
    if (id) lightboxImage.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1000';
  });
  let selectedPhotos = [];
  let postCounter = 0;

  document.getElementById('choose-photo').addEventListener('click', () => picker.click());
  document.getElementById('take-photo').addEventListener('click', () => cameraPicker.click());
  picker.addEventListener('change', () => selectPhotos(Array.from(picker.files || [])));
  cameraPicker.addEventListener('change', () => selectPhotos(Array.from(cameraPicker.files || [])));
  document.getElementById('remove-photo').addEventListener('click', clearPhoto);
  document.getElementById('refresh-gallery').addEventListener('click', loadGallery);
  document.getElementById('gallery-lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
  document.getElementById('gallery-consent').addEventListener('change', updateSubmitState);
  form.addEventListener('submit', submitPhoto);

  const petalField = document.querySelector('.gallery-petals');
  if (petalField && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 22; i++) {
      const petal = document.createElement('i');
      petal.className = 'petal';
      petal.style.left = `${Math.random() * 100}%`;
      petal.style.animationDelay = `${-Math.random() * 24}s`;
      petal.style.animationDuration = `${18 + Math.random() * 20}s`;
      petal.style.setProperty('--drift', `${Math.random() * 180 - 90}px`);
      petal.style.opacity = `${0.2 + Math.random() * 0.25}`;
      petalField.appendChild(petal);
    }
  }

  function updateSubmitState() {
    submitButton.disabled = !selectedPhotos.length || !document.getElementById('gallery-consent').checked || submitButton.dataset.busy === 'true';
  }

  async function selectPhotos(files) {
    clearPhoto(false);
    if (!files.length) return;
    showStatus('Preparing ' + files.length + (files.length === 1 ? ' photo' : ' photos') + ' for review…');
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
        showStatus('Please choose JPEG, PNG, or WebP photos. iPhone HEIC photos need to be saved as JPEG first.', true);
        continue;
      }
      try {
        const photo = { file, preview: await makeReviewPreview(file), uploaded: null, queued: false, objectUrl: URL.createObjectURL(file) };
        selectedPhotos.push(photo);
        const item = document.createElement('div');
        item.className = 'gallery-selected-item';
        const image = document.createElement('img');
        image.src = photo.objectUrl;
        image.alt = 'Preview of ' + (file.name || 'selected photo');
        const label = document.createElement('strong');
        label.textContent = file.name || 'Selected photo';
        item.append(image, label);
        previewList.appendChild(item);
      } catch (_) {
        showStatus('A photo could not be prepared for review. Try JPEG, PNG, or WebP files.', true);
      }
    }
    selectedPanel.hidden = !selectedPhotos.length;
    if (selectedPhotos.length) showStatus(selectedPhotos.length + ' photo' + (selectedPhotos.length === 1 ? '' : 's') + ' ready. Originals will keep their full quality.');
    updateSubmitState();
  }

  function clearPhoto(clearStatus = true) {
    selectedPhotos.forEach(photo => URL.revokeObjectURL(photo.objectUrl));
    selectedPhotos = [];
    previewList.replaceChildren();
    picker.value = '';
    cameraPicker.value = '';
    selectedPanel.hidden = true;
    if (clearStatus) showStatus('');
    updateSubmitState();
  }

  function showStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('is-error', Boolean(isError));
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Could not read the selected image.'));
      reader.readAsDataURL(file);
    });
  }

  async function loadImage(file) {
    if ('createImageBitmap' in window) return createImageBitmap(file);
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image decode failed.')); };
      image.src = url;
    });
  }

  async function makeReviewPreview(file) {
    const image = await loadImage(file);
    let longestEdge = 1800;
    let quality = 0.86;
    let dataUrl = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const scale = Math.min(1, longestEdge / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Canvas unavailable.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 5 * 1024 * 1024) break;
      if (quality > 0.55) quality -= 0.12;
      else longestEdge = Math.round(longestEdge * 0.78);
    }
    if (image.close) image.close();
    if (!dataUrl || dataUrl.length > 5 * 1024 * 1024) throw new Error('Could not create a review preview.');
    return dataUrl;
  }

  async function submitPhoto(event) {
    event.preventDefault();
    if (!selectedPhotos.length || !document.getElementById('gallery-consent').checked || submitButton.dataset.busy === 'true') return;
    submitButton.dataset.busy = 'true';
    submitButton.textContent = 'Uploading photos…';
    updateSubmitState();
    try {
      const total = selectedPhotos.length;
      for (let index = 0; index < total; index++) {
        const photo = selectedPhotos[index];
        if (photo.queued) continue;
        showStatus('Uploading and queuing photo ' + (index + 1) + ' of ' + total + '. Keep this page open until uploads finish…');
        if (!photo.uploaded) {
          const originalData = await readFileAsDataUrl(photo.file);
          photo.uploaded = await postToAppsScript({
            type: 'gallery_upload',
            website: form.elements.website.value,
            galleryConsent: 'yes',
            uploaderName: document.getElementById('gallery-name').value.trim(),
            mimeType: photo.file.type.toLowerCase(),
            imageData: originalData
          });
        }
        await postToAppsScript({
          type: 'gallery_queue_review',
          fileId: photo.uploaded.fileId,
          reviewToken: photo.uploaded.reviewToken,
          reviewImage: photo.preview
        });
        photo.queued = true;
      }
      showStatus('Your ' + total + ' original photo' + (total === 1 ? ' is' : 's are') + ' safely uploaded and queued for automatic review. You can leave this page; approved photos will appear in the gallery shortly.');
      clearPhoto(false);
      document.getElementById('gallery-name').value = '';
      document.getElementById('gallery-consent').checked = false;
    } catch (error) {
      const queuedCount = selectedPhotos.filter(photo => photo.queued).length;
      showStatus((error.message || 'We could not finish uploading these photos.') + ' ' + queuedCount + ' of ' + selectedPhotos.length + ' are safely queued; their originals remain private until approved.', true);
    } finally {
      submitButton.dataset.busy = 'false';
      submitButton.innerHTML = 'Share your photo <span aria-hidden="true">→</span>';
      updateSubmitState();
    }
  }

  function postToAppsScript(payload) {
    return new Promise((resolve, reject) => {
      const id = 'gallery-' + Date.now() + '-' + (++postCounter);
      const frame = document.createElement('iframe');
      frame.name = id;
      frame.title = 'Secure gallery upload transport';
      frame.className = 'gallery-transport-frame';
      const transport = document.createElement('form');
      transport.className = 'gallery-transport-form';
      transport.method = 'post';
      transport.action = WEB_APP_URL;
      transport.target = id;
      transport.acceptCharset = 'UTF-8';
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'payload';
      input.value = JSON.stringify({ ...payload, requestId: id });
      transport.appendChild(input);
      document.body.append(frame, transport);

      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        window.clearTimeout(timeout);
        transport.remove();
        frame.remove();
      };
      const onMessage = event => {
        const originHost = (() => { try { return new URL(event.origin).hostname; } catch (_) { return ''; } })();
        const trustedAppsScriptOrigin = originHost === 'script.google.com'
          || originHost === 'script.googleusercontent.com'
          || /[-.]script\.googleusercontent\.com$/.test(originHost);
        if ((event.source !== frame.contentWindow && !trustedAppsScriptOrigin)
          || !event.data || event.data.source !== 'wedding-sheets' || event.data.requestId !== id) return;
        cleanup();
        if (!event.data.ok) reject(new Error(event.data.message || 'The gallery service could not process this photo.'));
        else resolve(event.data.data || {});
      };
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error(payload.type === 'gallery_queue_review'
          ? 'The original is saved privately, but its review copy could not be queued in time. Keep this page open and retry.'
          : 'The upload is taking too long. Check your connection and try again.'));
      }, 240000);
      window.addEventListener('message', onMessage);
      transport.submit();
    });
  }

  function loadGallery() {
    loadStatus.textContent = 'Gathering the memories…';
    grid.replaceChildren();
    const callbackName = 'AnshWeddingGallery.receivePhotos';
    window.AnshWeddingGallery = window.AnshWeddingGallery || {};
    window.AnshWeddingGallery.receivePhotos = result => {
      if (!result || result.error) {
        loadStatus.textContent = result && result.error || 'The gallery is temporarily unavailable.';
        return;
      }
      renderPhotos(result.photos || []);
    };
    const script = document.createElement('script');
    script.src = WEB_APP_URL + '?action=list_gallery&callback=' + encodeURIComponent(callbackName) + '&_=' + Date.now();
    script.onerror = () => { loadStatus.textContent = 'The gallery is temporarily unavailable. Please try again shortly.'; };
    document.body.appendChild(script);
    window.setTimeout(() => script.remove(), 15000);
  }

  function renderPhotos(photos) {
    grid.replaceChildren();
    if (!photos.length) {
      loadStatus.textContent = 'The gallery is ready for its first memory. Share a photo above to begin.';
      return;
    }
    loadStatus.textContent = photos.length + (photos.length === 1 ? ' lovely moment' : ' lovely moments');
    photos.forEach(photo => {
      const button = document.createElement('button');
      button.className = 'gallery-photo';
      button.type = 'button';
      button.setAttribute('aria-label', 'Open wedding photo');
      const image = document.createElement('img');
      image.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(photo.id) + '&sz=w1000';
      image.alt = photo.alt || 'A memory from the wedding celebrations';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => { image.alt = 'This photo is temporarily unavailable.'; button.classList.add('is-unavailable'); });
      button.appendChild(image);
      const card = document.createElement('div');
      card.className = 'gallery-photo-card';
      card.appendChild(button);
      const download = document.createElement('a');
      download.className = 'gallery-download';
      download.href = 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(photo.id);
      download.target = '_blank';
      download.rel = 'noopener';
      download.textContent = 'Download original';
      download.setAttribute('aria-label', 'Download full-quality original photo');
      card.appendChild(download);
      button.addEventListener('click', () => {
        lightboxImage.dataset.driveFileId = photo.id;
        lightboxImage.dataset.fallbackTried = 'false';
        lightboxImage.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(photo.id) + '&sz=w1600';
        lightboxImage.alt = photo.alt || 'A memory from the wedding celebrations';
        lightboxDownload.href = 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(photo.id);
        lightbox.showModal();
      });
      grid.appendChild(card);
    });
  }

  loadGallery();
})();
