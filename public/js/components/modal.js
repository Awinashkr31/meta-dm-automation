/**
 * Modal component
 */
const Modal = {
  open(title, bodyHtml, footerHtml = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    document.getElementById('modal-overlay').classList.remove('hidden');
  },
  close() {
    document.getElementById('modal-overlay').classList.add('hidden');
  },
  confirm(title, message, onConfirm) {
    this.open(title, `<p style="color:var(--text-secondary)">${message}</p>`,
      `<button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
       <button class="btn btn-danger" id="modal-confirm-btn">Confirm</button>`
    );
    document.getElementById('modal-confirm-btn').onclick = () => { Modal.close(); onConfirm(); };
  }
};

document.getElementById('modal-close').addEventListener('click', () => Modal.close());
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'modal-overlay') Modal.close();
});
