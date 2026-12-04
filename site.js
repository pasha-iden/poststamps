// Layout-only preview: no submission, persistence or network request.
document.querySelector('#preorder-form').addEventListener('submit', event => {
    event.preventDefault();
    document.querySelector('#form-status').textContent = 'Это предварительный макет. Заявка не отправлена. Для связи используйте Telegram или email в разделе контактов.';
});
