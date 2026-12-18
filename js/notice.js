(function () {
	'use strict';

	var bar = document.getElementById('nbNoticeBar');
	if (!bar) return;

	var noticeId = bar.getAttribute('data-notice-id') || 'default';
	var dismissMode = bar.getAttribute('data-dismiss-mode') || 'session';
	var hasCustomColor = bar.getAttribute('data-custom-color') === 'Y';
	var marqueeMode = bar.getAttribute('data-marquee-mode') || 'auto';
	var marqueeSpeed = bar.getAttribute('data-marquee-speed') || 'normal';
	var rotationSec = parseInt(bar.getAttribute('data-rotation-interval') || '5', 10);
	if (isNaN(rotationSec) || rotationSec < 2) rotationSec = 5;

	var closeBtn = document.getElementById('nbCloseBtn');
	var counterEl = document.getElementById('nbCounter');
	var items = Array.prototype.slice.call(bar.querySelectorAll('.nb-item'));
	var key = 'nb_notice_dismiss_' + noticeId;

	/* ======================================================================
	   1. Dismiss State Check
	   ====================================================================== */
	if (dismissMode === 'session') {
		try {
			if (sessionStorage.getItem(key) === '1') {
				bar.hidden = true;
				return;
			}
		} catch (e) {}
	} else if (dismissMode === 'day') {
		try {
			var until = parseInt(localStorage.getItem(key) || '0', 10);
			if (until > Date.now()) {
				bar.hidden = true;
				return;
			}
		} catch (e) {}
	}

	/* ======================================================================
	   2. Layout Theme Sync (Bubbly & Dark Mode)
	   ====================================================================== */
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

	/* ======================================================================
	   3. Auto-Marquee (전광판) & Multi-Notice Rotation
	   ====================================================================== */
	var pxPerSec = marqueeSpeed === 'slow' ? 28 : marqueeSpeed === 'fast' ? 68 : 45;
	var MARQUEE_GAP = 48;
	var MIN_RESUME_WAIT_MS = 200;
	var currentIndex = 0;
	var rotateTimer = null;
	var rotateStartedAt = null;
	var remainingWaitMs = rotationSec * 1000;
	var touchResumeTimer = null;
	var activeTouchIds = {};
	var pauseReasons = {
		hover: false,
		focus: false,
		touch: false
	};
	var isPaused = false;
	var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function resetItemMarquee(item) {
		if (!item) return;
		var viewport = item.querySelector('.nb-viewport');
		var track = item.querySelector('.nb-track');
		if (!viewport || !track) return;

		viewport.classList.remove('is-marquee', 'is-marquee-loop', 'is-marquee-pan');
		track.style.removeProperty('--nb-loop-dist');
		track.style.removeProperty('--nb-pan-dist');
		track.style.removeProperty('--nb-marquee-dur');
		track.style.removeProperty('--nb-marquee-gap');

		var clones = track.querySelectorAll('.nb-marquee-clone');
		for (var i = 0; i < clones.length; i++) {
			clones[i].parentNode.removeChild(clones[i]);
		}
	}

	/**
	 * 활성 공지의 텍스트 넘침 여부를 측정하고 필요 시 전광판 애니메이션을 적용.
	 * 다중 로테이션 시 다음 공지까지 대기할 권장 시간(ms)을 반환.
	 */
	function setupItemMarquee(item) {
		var baseWaitMs = rotationSec * 1000;
		if (!item || marqueeMode === 'off' || reducedMotion) {
			resetItemMarquee(item);
			return baseWaitMs;
		}

		resetItemMarquee(item);

		var viewport = item.querySelector('.nb-viewport');
		var track = item.querySelector('.nb-track');
		var msgNode = track ? track.firstElementChild : null;
		if (!viewport || !track || !msgNode) return baseWaitMs;

		// 넘침 정밀 측정을 위해 일시적으로 전체 폭 계산
		var stage = item.parentNode;
		var badge = item.querySelector('.nb-badge');
		var availWidth = (stage ? stage.clientWidth : viewport.clientWidth)
			- (badge ? badge.offsetWidth + 12 : 0);
		if (availWidth <= 40) availWidth = viewport.clientWidth;

		var textWidth = Math.ceil(msgNode.scrollWidth);
		var overflow = textWidth - availWidth;
		var isOverflowing = overflow > 2;
		var isMulti = items.length > 1;

		if (!isOverflowing && marqueeMode !== 'always') {
			return baseWaitMs;
		}

		// 다중 로테이션 + 넘침: 처음부터 끝까지 편도 완독 후 다음 공지로 전환
		if (isMulti && isOverflowing && marqueeMode === 'auto') {
			var panDist = overflow + 18;
			var scrollSec = Math.max(2.6, panDist / pxPerSec);
			// 앞 12% + 뒤 14% 정지 구간 포함 총 애니메이션 시간
			var totalSec = scrollSec / 0.74;

			viewport.classList.add('is-marquee', 'is-marquee-pan');
			track.style.setProperty('--nb-pan-dist', '-' + panDist + 'px');
			track.style.setProperty('--nb-marquee-dur', totalSec.toFixed(2) + 's');
			// 강제 리플로우로 애니메이션 재시작 보장
			void track.offsetWidth;

			return Math.max(baseWaitMs, Math.ceil(totalSec * 1000) + 450);
		}

		// 단일 공지 넘침 또는 '항상 전광판 흐름' 모드: 끊김 없는 무한 루프 전광판
		var clone = msgNode.cloneNode(true);
		clone.classList.add('nb-marquee-clone');
		clone.setAttribute('aria-hidden', 'true');
		if (clone.tagName === 'A') {
			clone.setAttribute('tabindex', '-1');
		}
		track.appendChild(clone);

		var loopDist = textWidth + MARQUEE_GAP;
		var loopSec = Math.max(4.0, loopDist / pxPerSec);

		viewport.classList.add('is-marquee', 'is-marquee-loop');
		track.style.setProperty('--nb-marquee-gap', MARQUEE_GAP + 'px');
		track.style.setProperty('--nb-loop-dist', '-' + loopDist + 'px');
		track.style.setProperty('--nb-marquee-dur', loopSec.toFixed(2) + 's');
		void track.offsetWidth;

		return Math.max(baseWaitMs, Math.ceil((loopSec + 1.0) * 1000));
	}

	function clearRotateTimer() {
		if (rotateTimer !== null) {
			window.clearTimeout(rotateTimer);
			rotateTimer = null;
		}
		rotateStartedAt = null;
	}

	function clearTouchResumeTimer() {
		if (touchResumeTimer !== null) {
			window.clearTimeout(touchResumeTimer);
			touchResumeTimer = null;
		}
	}

	function hasActiveBarTouches() {
		for (var id in activeTouchIds) {
			if (Object.prototype.hasOwnProperty.call(activeTouchIds, id)) {
				return true;
			}
		}
		return false;
	}

	function clearActiveBarTouches() {
		activeTouchIds = {};
	}

	function addBarTouches(e) {
		if (!e || !e.changedTouches || !e.changedTouches.length) return;
		for (var i = 0; i < e.changedTouches.length; i++) {
			var t = e.changedTouches[i];
			if (t && typeof t.identifier !== 'undefined') {
				activeTouchIds[String(t.identifier)] = true;
			}
		}
	}

	function removeBarTouches(e) {
		if (!e || !e.changedTouches || !e.changedTouches.length) {
			clearActiveBarTouches();
			return;
		}
		for (var i = 0; i < e.changedTouches.length; i++) {
			var t = e.changedTouches[i];
			if (t && typeof t.identifier !== 'undefined') {
				delete activeTouchIds[String(t.identifier)];
			}
		}
	}

	function hasPauseReason() {
		return !!(pauseReasons.hover || pauseReasons.focus || pauseReasons.touch);
	}

	function scheduleNext(waitMs) {
		var duration = (typeof waitMs === 'number' && !isNaN(waitMs))
			? Math.max(0, waitMs)
			: rotationSec * 1000;

		remainingWaitMs = duration;
		clearRotateTimer();

		if (items.length <= 1 || isPaused || bar.hidden) return;

		rotateStartedAt = Date.now();
		rotateTimer = window.setTimeout(function () {
			rotateTimer = null;
			rotateStartedAt = null;
			remainingWaitMs = 0;
			showNotice((currentIndex + 1) % items.length);
		}, duration);
	}

	function showNotice(nextIdx) {
		if (!items.length) return;
		var prevItem = items[currentIndex];
		var nextItem = items[nextIdx];
		if (!nextItem) return;

		if (prevItem && prevItem !== nextItem) {
			prevItem.classList.remove('is-active');
			prevItem.classList.add('is-leaving');
			prevItem.setAttribute('aria-hidden', 'true');
			resetItemMarquee(prevItem);
			window.setTimeout(function () {
				prevItem.classList.remove('is-leaving');
			}, 380);
		}

		currentIndex = nextIdx;
		nextItem.classList.remove('is-leaving');
		nextItem.classList.add('is-active');
		nextItem.setAttribute('aria-hidden', 'false');

		if (counterEl) {
			counterEl.textContent = (currentIndex + 1) + '/' + items.length;
		}

		var waitMs = setupItemMarquee(nextItem);
		scheduleNext(waitMs);
	}

	// 초기 활성화 (+ 웹폰트 로드 완료 후 폭 재측정)
	if (items.length > 0) {
		var initialWait = setupItemMarquee(items[0]);
		scheduleNext(initialWait);

		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(function () {
				if (!bar.hidden && items[currentIndex]) {
					var updatedWait = setupItemMarquee(items[currentIndex]);
					scheduleNext(updatedWait);
				}
			});
		}
	}

	// 이전 / 다음 버튼 및 카운터 클릭
	var navBtns = bar.querySelectorAll('[data-nb-dir]');
	for (var n = 0; n < navBtns.length; n++) {
		navBtns[n].addEventListener('click', function () {
			var dir = this.getAttribute('data-nb-dir');
			var nextIdx = dir === 'prev'
				? (currentIndex - 1 + items.length) % items.length
				: (currentIndex + 1) % items.length;
			showNotice(nextIdx);
		});
	}

	// 호버 / 포커스 / 터치 홀드 중복 상태 관리 및 남은 대기 시간 보존
	function setPauseReason(reason, active) {
		if (!Object.prototype.hasOwnProperty.call(pauseReasons, reason)) return;
		pauseReasons[reason] = !!active;

		var shouldPause = hasPauseReason();
		if (shouldPause === isPaused) return;

		if (shouldPause) {
			isPaused = true;
			bar.classList.add('is-paused');
			if (rotateTimer !== null && rotateStartedAt !== null) {
				var elapsed = Math.max(0, Date.now() - rotateStartedAt);
				remainingWaitMs = Math.max(MIN_RESUME_WAIT_MS, remainingWaitMs - elapsed);
			}
			clearRotateTimer();
		} else {
			isPaused = false;
			bar.classList.remove('is-paused');
			if (items.length > 1 && !bar.hidden) {
				var nextWait = remainingWaitMs > 0 ? remainingWaitMs : rotationSec * 1000;
				scheduleNext(nextWait);
			}
		}
	}

	bar.addEventListener('mouseenter', function () {
		setPauseReason('hover', true);
	});
	bar.addEventListener('mouseleave', function () {
		setPauseReason('hover', false);
	});
	bar.addEventListener('focusin', function () {
		setPauseReason('focus', true);
	});
	bar.addEventListener('focusout', function (e) {
		if (e && e.relatedTarget && bar.contains(e.relatedTarget)) {
			return;
		}
		setPauseReason('focus', false);
	});
	bar.addEventListener('touchstart', function (e) {
		addBarTouches(e);
		clearTouchResumeTimer();
		setPauseReason('touch', true);
	}, { passive: true });
	bar.addEventListener('touchend', function (e) {
		removeBarTouches(e);
		if (hasActiveBarTouches()) {
			return;
		}
		if (!pauseReasons.touch) return;
		clearTouchResumeTimer();
		touchResumeTimer = window.setTimeout(function () {
			touchResumeTimer = null;
			setPauseReason('touch', false);
		}, 1200);
	}, { passive: true });
	bar.addEventListener('touchcancel', function (e) {
		removeBarTouches(e);
		if (hasActiveBarTouches()) {
			return;
		}
		clearTouchResumeTimer();
		setPauseReason('touch', false);
	}, { passive: true });

	// 뷰포트 크기 변경 시(모바일 회전 등) 전광판 재측정
	var resizeTimer = null;
	window.addEventListener('resize', function () {
		if (resizeTimer !== null) window.clearTimeout(resizeTimer);
		resizeTimer = window.setTimeout(function () {
			resizeTimer = null;
			if (!bar.hidden && items[currentIndex]) {
				var waitMs = setupItemMarquee(items[currentIndex]);
				scheduleNext(waitMs);
			}
		}, 180);
	});

	/* ======================================================================
	   4. Dismiss Button Handler
	   ====================================================================== */
	if (closeBtn && dismissMode !== 'none') {
		closeBtn.addEventListener('click', function () {
			clearRotateTimer();
			clearTouchResumeTimer();
			clearActiveBarTouches();
			if (resizeTimer !== null) {
				window.clearTimeout(resizeTimer);
				resizeTimer = null;
			}
			bar.hidden = true;
			try {
				if (dismissMode === 'session') {
					sessionStorage.setItem(key, '1');
				} else if (dismissMode === 'day') {
					localStorage.setItem(key, String(Date.now() + 86400000));
				}
			} catch (e) {}
		});
	}
})();
