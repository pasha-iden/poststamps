// Layout-only preview: no submission, persistence or network request.
document.querySelector('[data-copyright-year]').textContent = new Date().getFullYear();
document.querySelector('#preorder-form').addEventListener('submit', event => {
    event.preventDefault();
    document.querySelector('#form-status').textContent = 'Это предварительный макет. Заявка не отправлена. Для связи используйте Telegram или email в разделе контактов.';
});

const warrantyForm = document.querySelector('#warranty-form');
const warrantySerial = document.querySelector('#warranty-serial');
const warrantyResult = document.querySelector('#warranty-result');
warrantyForm.addEventListener('submit', event => {
    event.preventDefault();
    const serial = warrantySerial.value.trim();
    if (!serial) {
        warrantySerial.setCustomValidity('Введите серийный номер.');
        warrantySerial.reportValidity();
        return;
    }
    warrantyResult.textContent = 'Это предварительный макет. Проверка серийного номера пока не подключена. Данные не отправлены.';
});
warrantySerial.addEventListener('input', () => {
    warrantySerial.setCustomValidity('');
    warrantyResult.textContent = '';
});
