(function () {
  if (window.lucide) {
    window.lucide.createIcons();
  }

  const page = window.VOTE_PAGE || {};
  const storageKey = page.storageKey || 'pirotecnia-cero-nogoya-voted';
  const voteForm = document.getElementById('voteForm');
  const clientVoted = document.getElementById('clientVoted');
  const localVotedAlert = document.getElementById('localVotedAlert');
  const copyButton = document.getElementById('copyLinkButton');
  const shareUrl = document.getElementById('shareUrl');

  function setLocalVoted() {
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // El servidor mantiene la protección principal aunque localStorage no esté disponible.
    }
  }

  function hasLocalVoted() {
    try {
      return window.localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  }

  function showLocalAlreadyVoted() {
    if (localVotedAlert) {
      localVotedAlert.classList.remove('is-hidden');
    }
    if (clientVoted) {
      clientVoted.value = '1';
    }
    if (voteForm) {
      const submitButton = voteForm.querySelector('button[type="submit"]');
      const inputs = voteForm.querySelectorAll('input[type="radio"]');
      inputs.forEach((input) => {
        input.disabled = true;
      });
      if (submitButton) {
        submitButton.disabled = true;
      }
    }
  }

  if (page.success) {
    setLocalVoted();
  }

  if (!page.success && hasLocalVoted()) {
    showLocalAlreadyVoted();
  }

  if (voteForm) {
    voteForm.addEventListener('submit', function (event) {
      if (hasLocalVoted()) {
        event.preventDefault();
        showLocalAlreadyVoted();
      }
    });
  }

  if (copyButton && shareUrl) {
    copyButton.addEventListener('click', async function () {
      const text = shareUrl.value;
      try {
        await navigator.clipboard.writeText(text);
        copyButton.querySelector('span').textContent = 'Copiado';
        setTimeout(() => {
          copyButton.querySelector('span').textContent = 'Copiar';
        }, 1600);
      } catch {
        shareUrl.focus();
        shareUrl.select();
      }
    });
  }
})();
