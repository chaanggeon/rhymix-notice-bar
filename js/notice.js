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
	   2.5. Fixed / Absolute Top Header Overlap Protection
	   ====================================================================== */
	var trackedHeaders = [];
	var headersScannedFull = false;
	var barAnchorTop = 0;
	var barAnchorKnown = false;
	var lastBarHeight = null;
	var lastBarOffset = null;
	var scrollRaf = null;
	var HEADER_TAGS = { HEADER: true, NAV: true, DIV: true, SECTION: true };

	function getScrollY() {
		if (typeof window.pageYOffset === 'number') return window.pageYOffset;
		if (typeof window.scrollY === 'number') return window.scrollY;
		if (document.documentElement && typeof document.documentElement.scrollTop === 'number') {
			return document.documentElement.scrollTop;
		}
		return 0;
	}

	function restoreEntryTop(entry) {
		if (!entry || !entry.el || !entry.el.style) return;
		if (entry.origInlineTop) {
			entry.el.style.setProperty('top', entry.origInlineTop, entry.origInlineTopPriority || '');
		} else {
			entry.el.style.removeProperty('top');
		}
	}

	function restoreHeaderOffsets() {
		for (var i = 0; i < trackedHeaders.length; i++) {
			restoreEntryTop(trackedHeaders[i]);
		}
		trackedHeaders = [];
		headersScannedFull = false;
		barAnchorTop = 0;
		barAnchorKnown = false;
		if (bar.hidden && document.documentElement && document.documentElement.style && document.documentElement.style.removeProperty) {
			document.documentElement.style.removeProperty('--nb-bar-height');
			document.documentElement.style.removeProperty('--nb-bar-offset');
			lastBarHeight = null;
			lastBarOffset = null;
		}
	}

	function hasTrackedAncestor(el) {
		for (var i = 0; i < trackedHeaders.length; i++) {
			var tracked = trackedHeaders[i].el;
			if (tracked === el || (tracked && typeof tracked.contains === 'function' && tracked.contains(el))) {
				return true;
			}
		}
		return false;
	}

	function discoverOverlappingHeaders(barRect, barHeight) {
		if (!document.body || typeof document.body.getElementsByTagName !== 'function') return;
		if (barHeight <= 0) return;

		var viewportW = window.innerWidth || (document.documentElement ? document.documentElement.clientWidth : 0) || 0;
		var minWidth = viewportW > 0 ? viewportW * 0.5 : 240;
		var scrollY = Math.max(0, getScrollY());
		// 공지바의 문서 최상단 기준 수직 영역 (스크롤 위치·완전 노출 여부와 무관하게 일정)
		var barDocTop = barRect.top + scrollY;
		var barDocBottom = barDocTop + barHeight;
		var minBandTop = Math.min(barRect.top, barDocTop);
		var maxBandBottom = Math.max(barRect.bottom, barDocBottom);
		var nodes = document.body.getElementsByTagName('*');

		for (var i = 0; i < nodes.length; i++) {
			var el = nodes[i];
			if (!el || !el.tagName || !HEADER_TAGS[el.tagName.toUpperCase()]) continue;
			if (el === bar || (typeof bar.contains === 'function' && bar.contains(el))) continue;
			if (hasTrackedAncestor(el)) continue;
			if (typeof el.getBoundingClientRect !== 'function') continue;

			var rect = el.getBoundingClientRect();
			if (rect.width < minWidth) continue;
			if (rect.height < 24 || rect.height > 220) continue;
			if (rect.top >= maxBandBottom || rect.bottom <= minBandTop + 1) continue;

			var cs = window.getComputedStyle(el);
			if (!cs) continue;
			if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
			if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
			if (cs.top === 'auto' && cs.bottom !== 'auto') continue;

			if (cs.position === 'fixed') {
				// 고정 헤더는 뷰포트 좌표 그대로 문서 최상단 기준 공지바 영역([barDocTop, barDocBottom])과 겹치는지 판정
				if (rect.top >= barDocBottom || rect.bottom <= barDocTop + 1) continue;
			} else {
				// 절대 위치 헤더는 문서 좌표([rect.top + scrollY, rect.bottom + scrollY])로 공지바 영역과 겹치는지 판정
				var absDocTop = rect.top + scrollY;
				var absDocBottom = rect.bottom + scrollY;
				if (absDocTop >= barDocBottom || absDocBottom <= barDocTop + 1) continue;
				var op = el.offsetParent;
				if (op && op !== document.body && op !== document.documentElement) {
					if (typeof op.getBoundingClientRect !== 'function') continue;
					if (op.getBoundingClientRect().top + scrollY > barDocTop + 4) continue;
				}
			}

			var baseTopPx = parseFloat(cs.top);
			if (isNaN(baseTopPx)) baseTopPx = Math.max(0, Math.round(rect.top));

			trackedHeaders.push({
				el: el,
				position: cs.position,
				baseTopPx: baseTopPx,
				origInlineTop: el.style && el.style.getPropertyValue ? el.style.getPropertyValue('top') : '',
				origInlineTopPriority: el.style && el.style.getPropertyPriority ? el.style.getPropertyPriority('top') : ''
			});
		}
	}

	function applyHeaderOffsets(barRect, barHeight) {
		// 상단 여백(barAnchorTop)을 제외한 순수 공지바 가시 높이만 0~barHeight 범위로 제한해 보정
		var shiftPx = Math.max(0, Math.min(barHeight, Math.round(barRect.bottom - barAnchorTop)));

		if (document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
			if (barHeight !== lastBarHeight) {
				document.documentElement.style.setProperty('--nb-bar-height', barHeight + 'px');
				lastBarHeight = barHeight;
			}
			if (shiftPx !== lastBarOffset) {
				document.documentElement.style.setProperty('--nb-bar-offset', shiftPx + 'px');
				lastBarOffset = shiftPx;
			}
		}

		for (var i = 0; i < trackedHeaders.length; i++) {
			var entry = trackedHeaders[i];
			if (entry.position === 'fixed') {
				if (shiftPx > 0) {
					entry.el.style.setProperty('top', (entry.baseTopPx + shiftPx) + 'px', 'important');
				} else {
					restoreEntryTop(entry);
				}
			} else if (entry.position === 'absolute') {
				if (barHeight > 0) {
					entry.el.style.setProperty('top', (entry.baseTopPx + barHeight) + 'px', 'important');
				} else {
					restoreEntryTop(entry);
				}
			}
		}
	}

	function syncHeaderOffsets(forceRescan) {
		if (bar.hidden) {
			restoreHeaderOffsets();
			return;
		}
		if (!document.body || !window.getComputedStyle || typeof bar.getBoundingClientRect !== 'function') {
			return;
		}
		if (forceRescan) {
			restoreHeaderOffsets();
		}
		var barRect = bar.getBoundingClientRect();
		var barHeight = Math.max(0, Math.round(barRect.height || bar.offsetHeight || 0));
		var scrollY = Math.max(0, getScrollY());
		var docTop = barRect.top + scrollY;
		if (!barAnchorKnown || scrollY > 0 || docTop >= 0) {
			barAnchorTop = Math.max(0, Math.round(docTop));
			barAnchorKnown = true;
		}
		var isAtDocumentTop = barHeight > 0 && barRect.top >= -1 && barRect.bottom >= barHeight - 1 && scrollY <= 1;

		if (!headersScannedFull && barRect.bottom > 0 && barHeight > 0) {
			discoverOverlappingHeaders(barRect, barHeight);
			if (isAtDocumentTop) {
				headersScannedFull = true;
			}
		}
		applyHeaderOffsets(barRect, barHeight);
	}

	syncHeaderOffsets(false);
	window.addEventListener('scroll', function () {
		if (bar.hidden) return;
		if (scrollRaf !== null) return;
		var run = function () {
			scrollRaf = null;
			if (bar.hidden) return;
			if (headersScannedFull && !trackedHeaders.length && lastBarOffset === 0) {
				var quickRect = typeof bar.getBoundingClientRect === 'function' ? bar.getBoundingClientRect() : null;
				if (!quickRect || quickRect.bottom <= barAnchorTop) return;
			}
			syncHeaderOffsets(false);
		};
		if (typeof window.requestAnimationFrame === 'function') {
			scrollRaf = window.requestAnimationFrame(run);
		} else {
			run();
		}
	}, { passive: true });
	window.addEventListener('load', function () {
		if (!bar.hidden && (!headersScannedFull || !trackedHeaders.length)) {
			syncHeaderOffsets(true);
		}
	});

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
		if (!item || marqueeMode === 'off') {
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
				if (!bar.hidden) {
					syncHeaderOffsets(false);
					if (items[currentIndex]) {
						var updatedWait = setupItemMarquee(items[currentIndex]);
						scheduleNext(updatedWait);
					}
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

	// 뷰포트 크기 변경 시(모바일 회전 등) 전광판 재측정 및 고정 헤더 오프셋 재계산
	var resizeTimer = null;
	window.addEventListener('resize', function () {
		if (resizeTimer !== null) window.clearTimeout(resizeTimer);
		resizeTimer = window.setTimeout(function () {
			resizeTimer = null;
			if (!bar.hidden) {
				syncHeaderOffsets(true);
				if (items[currentIndex]) {
					var waitMs = setupItemMarquee(items[currentIndex]);
					scheduleNext(waitMs);
				}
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
			if (scrollRaf !== null && typeof window.cancelAnimationFrame === 'function') {
				window.cancelAnimationFrame(scrollRaf);
				scrollRaf = null;
			}
			bar.hidden = true;
			restoreHeaderOffsets();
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
