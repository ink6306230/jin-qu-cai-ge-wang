'use strict';

/**
 * Spotify-themed native <dialog> helper.
 * Replaces browser confirm() / prompt() with accessible, dark-mode modals.
 */

function getElements() {
  return {
    dialog: document.getElementById('appDialog'),
    title: document.getElementById('appDialogTitle'),
    msg: document.getElementById('appDialogMessage'),
    input: document.getElementById('appDialogInput'),
    cancel: document.getElementById('appDialogCancel'),
    confirm: document.getElementById('appDialogConfirm'),
  };
}

export function showConfirmDialog({
  title = '確認操作',
  message = '',
  confirmText = '確認',
  cancelText = '取消',
} = {}) {
  const els = getElements();
  if (!els.dialog || typeof els.dialog.showModal !== 'function') {
    try { return Promise.resolve(window.confirm(message || title)); } catch { return Promise.resolve(false); }
  }
  return new Promise((resolve) => {
    els.title.textContent = title;
    els.msg.textContent = message;
    els.input.hidden = true;
    els.input.value = '';
    els.confirm.textContent = confirmText;
    els.cancel.textContent = cancelText;
    els.cancel.hidden = false;

    const onClose = () => {
      els.dialog.removeEventListener('close', onClose);
      els.dialog.removeEventListener('click', onBackdrop);
      resolve(els.dialog.returnValue === 'confirm');
    };
    const onBackdrop = (ev) => {
      if (ev.target === els.dialog) els.dialog.close('cancel');
    };
    els.dialog.addEventListener('close', onClose);
    els.dialog.addEventListener('click', onBackdrop);
    els.dialog.showModal();
    els.confirm.focus();
  });
}

export function showCopyDialog({
  title = '複製邀請連結',
  message = '請手動複製呢條連結俾朋友：',
  value = '',
  confirmText = '完成',
} = {}) {
  const els = getElements();
  if (!els.dialog || typeof els.dialog.showModal !== 'function') {
    try { window.prompt(message, value); } catch {}
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    els.title.textContent = title;
    els.msg.textContent = message;
    els.input.hidden = false;
    els.input.value = value;
    els.confirm.textContent = confirmText;
    els.cancel.hidden = true;

    const onSelect = () => els.input.select();
    const onClose = () => {
      els.input.removeEventListener('focus', onSelect);
      els.input.removeEventListener('click', onSelect);
      els.dialog.removeEventListener('close', onClose);
      els.dialog.removeEventListener('click', onBackdrop);
      resolve();
    };
    const onBackdrop = (ev) => {
      if (ev.target === els.dialog) els.dialog.close('confirm');
    };
    els.input.addEventListener('focus', onSelect);
    els.input.addEventListener('click', onSelect);
    els.dialog.addEventListener('close', onClose);
    els.dialog.addEventListener('click', onBackdrop);
    els.dialog.showModal();
    els.input.focus();
    els.input.select();
  });
}
