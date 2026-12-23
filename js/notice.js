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
	var MIN_RESUME_WAIT_MS = 200;
	var MARQUEE_LEFT_SAFE_PX = 12;
	var AUTO_FADE_LEAD_SEC = 0.65;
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

		viewport.classList.remove(
			'is-marquee',
			'is-marquee-loop',
			'is-marquee-pan',
			'is-marquee-pan-loop',
			'is-marquee-ticker',
			'is-marquee-ticker-once'
		);
		track.style.removeProperty('--nb-loop-dist');
		track.style.removeProperty('--nb-pan-dist');
		track.style.removeProperty('--nb-ticker-start');
		track.style.removeProperty('--nb-ticker-end');
		track.style.removeProperty('--nb-marquee-dur');
		track.style.removeProperty('--nb-marquee-delay');
		track.style.removeProperty('--nb-marquee-gap');

		var clones = track.querySelectorAll('.nb-marquee-clone');
		for (var i = 0; i < clones.length; i++) {
			clones[i].parentNode.removeChild(clones[i]);
		}
	}

	/**
	 * 활성 공지의 텍스트 넘침 여부를 측정하고 필요 시 전광판 애니메이션을 적용.
	 * 텍스트 복제 없이 단일 문구만 흐르도록 처리해 동일 공지 중복 노출을 방지.
	 * 다중 로테이션 시 다음 공지까지 대기할 권장 시간(ms)을 반환.
	 */
	function setupItemMarquee(item, isAutoTransition) {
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
		if (availWidth <= 0 || textWidth <= 0) {
			return baseWaitMs;
		}

		var overflow = textWidth - availWidth;
		var isOverflowing = overflow > 2;
		var isMulti = items.length > 1;

		if (!isOverflowing && marqueeMode !== 'always') {
			return baseWaitMs;
		}

		// '항상 전광판 흐름' 모드: 복제 없이 단일 문구가 좌측 마스크 밖에서 시작해 연속 흐름
		// - 초기·수동전환 시 좌측 페이드 마스크(10px) 바깥(12px)에 즉시 표시되어 일시정지 중에도 선명하게 읽힘
		// - 자동 전환 시 페이드인(0.32s) 이동 거리와 시선 확보 여유(0.65s)를 두고 시작해 첫 글자 잘림 방지
		// - infinite 루프로 짧은 공지가 지나간 뒤에도 다음 공지 전환까지 배지만 남는 공백 없이 계속 흐름
		if (marqueeMode === 'always') {
			var tickerDist = availWidth + textWidth;
			var tickerSec = Math.round(Math.max(5.0, tickerDist / pxPerSec) * 1000) / 1000;
			var actualSpeed = tickerDist / tickerSec;
			var baseStartX = Math.min(MARQUEE_LEFT_SAFE_PX, Math.floor(availWidth * 0.25));
			var startX = baseStartX;
			if (isAutoTransition && !isPaused) {
				var autoLeadX = MARQUEE_LEFT_SAFE_PX + Math.ceil(actualSpeed * AUTO_FADE_LEAD_SEC);
				startX = Math.min(Math.max(baseStartX, Math.floor(availWidth * 0.5)), autoLeadX);
			}
			startX = Math.max(0, Math.min(availWidth - 1, startX));

			var entrySec = Math.round(tickerSec * ((availWidth - startX) / tickerDist) * 1000) / 1000;
			var exitSec = Math.max(0, tickerSec - entrySec);

			viewport.classList.add('is-marquee', 'is-marquee-ticker');
			track.style.setProperty('--nb-ticker-start', availWidth + 'px');
			track.style.setProperty('--nb-ticker-end', '-' + textWidth + 'px');
			track.style.setProperty('--nb-marquee-dur', tickerSec.toFixed(3) + 's');
			track.style.setProperty('--nb-marquee-delay', '-' + entrySec.toFixed(3) + 's');
			// 강제 리플로우로 애니메이션 재시작 보장
			void track.offsetWidth;

			return isMulti
				? Math.max(baseWaitMs, Math.ceil(exitSec * 1000))
				: baseWaitMs;
		}

		var panDist = overflow + 18;
		var scrollSec = Math.max(2.6, panDist / pxPerSec);

		// 다중 로테이션 + 넘침: 처음부터 끝까지 편도 완독 후 다음 공지로 전환
		if (isMulti) {
			// 앞 12% + 뒤 14% 정지 구간 포함 총 애니메이션 시간
			var totalSec = scrollSec / 0.74;

			viewport.classList.add('is-marquee', 'is-marquee-pan');
			track.style.setProperty('--nb-pan-dist', '-' + panDist + 'px');
			track.style.setProperty('--nb-marquee-dur', totalSec.toFixed(2) + 's');
			void track.offsetWidth;

			return Math.max(baseWaitMs, Math.ceil(totalSec * 1000) + 450);
		}

		// 단일 공지 넘침(자동): 복제 없이 처음부터 끝까지 완독 후 부드럽게 페이드 리셋하며 반복
		var singleTotalSec = scrollSec / 0.68;

		viewport.classList.add('is-marquee', 'is-marquee-pan-loop');
		track.style.setProperty('--nb-pan-dist', '-' + panDist + 'px');
		track.style.setProperty('--nb-marquee-dur', singleTotalSec.toFixed(2) + 's');
		void track.offsetWidth;

		return baseWaitMs;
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
			showNotice((currentIndex + 1) % items.length, true);
		}, duration);
	}

	function showNotice(nextIdx, isAutoTransition) {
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

		var waitMs = setupItemMarquee(nextItem, !!isAutoTransition);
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
