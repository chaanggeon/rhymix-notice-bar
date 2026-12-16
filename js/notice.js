(function () {
	'use strict';

	var bar = document.getElementById('nbNoticeBar');
	if (!bar) return;

	var noticeId = bar.getAttribute('data-notice-id') || 'default';
	var mode = bar.getAttribute('data-dismiss-mode') || 'session';
	var hasCustomColor = bar.getAttribute('data-custom-color') === 'Y';
	var closeBtn = document.getElementById('nbCloseBtn');
	var key = 'nb_notice_dismiss_' + noticeId;

	// Sync Bubbly layout accent color when addon accent_color is not explicitly set
	function syncLayoutAccent() {
		if (hasCustomColor) return;
		var shell = document.querySelector('.bb-shell');
		if (!shell || !window.getComputedStyle) return;
		var cs = window.getComputedStyle(shell);
		var acc = cs.getPropertyValue('--bb-accent').trim();
		var onAcc = cs.getPropertyValue('--bb-on-accent').trim();
		var soft = cs.getPropertyValue('--bb-accent-soft').trim();
		var grad = cs.getPropertyValue('--bb-hero-bg').trim();
		if (acc) bar.style.setProperty('--nb-accent', acc);
		if (onAcc) bar.style.setProperty('--nb-on', onAcc);
		if (grad) {
			if (document.documentElement.getAttribute('data-bubbly-theme') === 'dark') {
				bar.style.setProperty('--nb-bg-dark', grad);
			} else {
				bar.style.setProperty('--nb-bg', grad);
			}
		} else if (soft) {
			bar.style.setProperty('--nb-bg', soft);
		}
	}

	syncLayoutAccent();
	if (typeof MutationObserver !== 'undefined') {
		var obs = new MutationObserver(syncLayoutAccent);
		obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-bubbly-theme'] });
	}

	// Check saved dismiss state
	if (mode === 'session') {
		try {
			if (sessionStorage.getItem(key) === '1') {
				bar.hidden = true;
				return;
			}
		} catch (e) {}
	} else if (mode === 'day') {
		try {
			var until = parseInt(localStorage.getItem(key) || '0', 10);
			if (until > Date.now()) {
				bar.hidden = true;
				return;
			}
		} catch (e) {}
	}

	if (closeBtn && mode !== 'none') {
		closeBtn.addEventListener('click', function () {
			bar.hidden = true;
			try {
				if (mode === 'session') {
					sessionStorage.setItem(key, '1');
				} else if (mode === 'day') {
					localStorage.setItem(key, String(Date.now() + 86400000));
				}
			} catch (e) {}
		});
	}
})();
