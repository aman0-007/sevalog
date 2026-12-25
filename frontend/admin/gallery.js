// Gallery posts: photo, category and short text. Shown to everyone on the Seva Hub page.
const { esc } = Utils;
const PAGE_SIZE = 12;
const MAX_IMAGE_SIDE = 1280;
let galleryPage = 1;

window.openModal = () => document.getElementById('activityModal').classList.add('active');
window.closeModal = () => {
    document.getElementById('activityModal').classList.remove('active');
    document.getElementById('activityForm').reset();
    document.getElementById('image-preview').style.display = 'none';
};

// Phone photos are much larger than needed. Scale them down before sending.
async function toSmallJpeg(file) {
    const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('This file is not a picture that the browser can read. Use a JPEG or PNG file.');
    });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff'; // transparent areas would turn black
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.82);
}

window.previewImage = (event) => {
    const file = event.target.files[0];
    const preview = document.getElementById('image-preview');
    if (!file) {
        preview.style.display = 'none';
        return;
    }
    const url = URL.createObjectURL(file);
    preview.onload = () => URL.revokeObjectURL(url);
    preview.src = url;
    preview.style.display = 'block';
};

async function loadGallery(page = galleryPage) {
    galleryPage = page;
    const grid = document.getElementById('gallery-grid');
    try {
        const { data, pagination } = await ApiClient.request(`/public/gallery?limit=${PAGE_SIZE}&offset=${(page - 1) * PAGE_SIZE}`);
        if (data.length === 0 && page > 1) return loadGallery(page - 1);
        grid.innerHTML = data.length === 0 ? '<p style="color: var(--text-muted);">No posts yet. Use "Post Activity" to add the first one.</p>' : data.map((post) => `
            <div class="activity-card">
                <img src="${esc(ApiClient.baseUrl + post.image_path)}" class="activity-image" alt="${esc(post.title)}" loading="lazy">
                <div class="activity-content">
                    <h3>${esc(post.title)}</h3>
                    <p>${esc(post.description || 'No description provided.')}</p>
                    <div class="impact-badges">
                        <div class="impact-item"><i data-lucide="users"></i> ${esc(post.people_reached)} Reached</div>
                        <div class="impact-item"><i data-lucide="tag"></i> ${esc(post.category)}</div>
                        <button type="button" class="icon-btn" data-click="deletePost" data-args="${Utils.args(post.post_id, post.title)}" aria-label="Delete ${esc(post.title)}"><i data-lucide="trash-2"></i></button>
                    </div>
                </div>
            </div>`).join('');
        Utils.renderPager(document.getElementById('gallery-pager'), pagination, loadGallery);
        if (window.lucide) lucide.createIcons();
    } catch (error) {
        grid.innerHTML = `<p style="color: #EF4444;">The gallery could not be loaded: ${esc(error.message)}</p>`;
    }
}

window.deletePost = async (id, title) => {
    if (!await Dialog.confirm(`Delete "${title}" from the gallery?`, { okLabel: 'Delete', danger: true })) return;
    try {
        await ApiClient.request(`/admin/gallery/${id}`, 'DELETE');
        loadGallery();
    } catch (error) {
        Dialog.alert(`Failed to delete the post: ${error.message}`);
    }
};

document.getElementById('activityForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = document.getElementById('submit-btn');
    const file = document.getElementById('file-input').files[0];
    if (!file) return Dialog.alert('Please choose a photo.');

    button.innerText = 'Publishing...';
    button.disabled = true;
    try {
        await ApiClient.request('/admin/gallery', 'POST', {
            title: document.getElementById('act-title').value.trim(),
            description: document.getElementById('act-desc').value.trim() || null,
            people_reached: Number(document.getElementById('act-reached').value) || 0,
            category: document.getElementById('act-category').value,
            image: await toSmallJpeg(file),
        }, 60000);
        window.closeModal();
        loadGallery(1);
    } catch (error) {
        Dialog.alert(`Failed to publish the post: ${error.message}`);
    } finally {
        button.innerText = 'Publish Post';
        button.disabled = false;
    }
});

document.addEventListener('DOMContentLoaded', () => ApiClient.isSignedIn() && loadGallery());

window.chooseFile = () => document.getElementById('file-input').click();

// Called from the HTML (see js/ui.js)
Actions.allow(
    'chooseFile', 'closeModal', 'deletePost', 'openModal', 'previewImage',
);
