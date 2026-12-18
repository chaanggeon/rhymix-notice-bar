<?php
if (!defined('RX_VERSION') && !defined('__XE__'))
{
	exit();
}

// after_module_proc 시점에서 HTML 일반 페이지에만 공지바 주입 (Context::addBodyHeader 사용)
if ($called_position !== 'after_module_proc')
{
	return;
}

if (Context::get('module') === 'admin' || Context::getResponseMethod() !== 'HTML')
{
	return;
}

if (Context::get('popup') == 1)
{
	return;
}

// 중복 삽입 방지
static $notice_bar_rendered = false;
if ($notice_bar_rendered)
{
	return;
}

// 노출 대상 체크
$display_target = !empty($addon_info->display_target) ? (string)$addon_info->display_target : 'all';
$is_logged = (bool)Context::get('is_logged');
if ($display_target === 'guest' && $is_logged)
{
	return;
}
if ($display_target === 'member' && !$is_logged)
{
	return;
}

// 안전한 URL 스킴 판별 (http/https/상대경로/#/쿼리만 허용)
$is_safe_url = function ($url) {
	$url = trim((string)$url);
	if ($url === '')
	{
		return false;
	}
	return (bool)preg_match('~^(https?://|/|\?|#)~i', $url);
};

$default_badge = (isset($addon_info->badge_text) && trim((string)$addon_info->badge_text) !== '')
	? trim((string)$addon_info->badge_text)
	: 'NOTICE';

// 공지 1~5 슬롯 수집 (슬롯 1은 기존 v1.0 설정 키 badge_text / notice_text / notice_url 그대로 호환)
$slot_keys = array(
	array('badge' => 'badge_text', 'text' => 'notice_text', 'url' => 'notice_url'),
	array('badge' => 'badge_text_2', 'text' => 'notice_text_2', 'url' => 'notice_url_2'),
	array('badge' => 'badge_text_3', 'text' => 'notice_text_3', 'url' => 'notice_url_3'),
	array('badge' => 'badge_text_4', 'text' => 'notice_text_4', 'url' => 'notice_url_4'),
	array('badge' => 'badge_text_5', 'text' => 'notice_text_5', 'url' => 'notice_url_5'),
);

$items = array();
$hash_parts = array();

foreach ($slot_keys as $slot)
{
	$text_key = $slot['text'];
	$badge_key = $slot['badge'];
	$url_key = $slot['url'];

	$raw_text = isset($addon_info->$text_key) ? trim((string)$addon_info->$text_key) : '';
	if ($raw_text === '')
	{
		continue;
	}

	$slot_badge = (isset($addon_info->$badge_key) && trim((string)$addon_info->$badge_key) !== '')
		? trim((string)$addon_info->$badge_key)
		: $default_badge;

	$raw_url = isset($addon_info->$url_key) ? trim((string)$addon_info->$url_key) : '';
	$slot_url = $is_safe_url($raw_url) ? $raw_url : '';

	// 개행이 포함된 텍스트가 저장된 경우에도 한 줄 공지로 정리
	$clean_text = trim((string)preg_replace('/\s+/', ' ', $raw_text));
	if ($clean_text === '')
	{
		continue;
	}

	$items[] = array(
		'badge' => $slot_badge,
		'text' => $clean_text,
		'url' => $slot_url,
	);
	$hash_parts[] = $slot_badge . '|' . $clean_text . '|' . $slot_url;
}

if (empty($items))
{
	return;
}

$notice_bar_rendered = true;

// 정적 CSS / JS 로드
Context::loadFile(array('./addons/notice_bar/css/notice.css', '', '', null), true);
Context::loadFile(array('./addons/notice_bar/js/notice.js', 'body', '', null), true);

$open_new_tab = (isset($addon_info->open_new_tab) && $addon_info->open_new_tab === 'Y');

$dismiss_mode = !empty($addon_info->dismiss_mode) ? (string)$addon_info->dismiss_mode : 'session';
if (!in_array($dismiss_mode, array('session', 'day', 'none'), true))
{
	$dismiss_mode = 'session';
}

$marquee_mode = !empty($addon_info->marquee_mode) ? (string)$addon_info->marquee_mode : 'auto';
if (!in_array($marquee_mode, array('auto', 'always', 'off'), true))
{
	$marquee_mode = 'auto';
}

$marquee_speed = !empty($addon_info->marquee_speed) ? (string)$addon_info->marquee_speed : 'normal';
if (!in_array($marquee_speed, array('slow', 'normal', 'fast'), true))
{
	$marquee_speed = 'normal';
}

$rotation_interval = isset($addon_info->rotation_interval) ? (int)$addon_info->rotation_interval : 5;
if (!in_array($rotation_interval, array(3, 5, 8, 12), true))
{
	$rotation_interval = 5;
}

$rotation_effect = !empty($addon_info->rotation_effect) ? (string)$addon_info->rotation_effect : 'slide';
if (!in_array($rotation_effect, array('slide', 'fade'), true))
{
	$rotation_effect = 'slide';
}

$notice_id = substr(md5(implode("\n", $hash_parts)), 0, 10);

// 사용자 지정 HEX 색상이 있는 경우 자동 파스텔 틴트 계산
$inline_style = '';
$raw_hex = isset($addon_info->accent_color) ? ltrim(trim((string)$addon_info->accent_color), '#') : '';
if (strlen($raw_hex) === 3 && ctype_xdigit($raw_hex))
{
	$raw_hex = $raw_hex[0] . $raw_hex[0] . $raw_hex[1] . $raw_hex[1] . $raw_hex[2] . $raw_hex[2];
}
if (strlen($raw_hex) === 6 && ctype_xdigit($raw_hex))
{
	$r = hexdec(substr($raw_hex, 0, 2));
	$g = hexdec(substr($raw_hex, 2, 2));
	$b = hexdec(substr($raw_hex, 4, 2));
	$lum = (0.299 * $r + 0.587 * $g + 0.114 * $b) / 255;
	$on = ($lum > 0.67) ? '#262436' : '#ffffff';
	$soft = sprintf('#%02x%02x%02x', (int)round($r * 0.13 + 221.85), (int)round($g * 0.13 + 221.85), (int)round($b * 0.13 + 221.85));
	$r2 = min(240, max(120, (int)round($b * 0.65 + 100)));
	$g2 = min(235, max(115, (int)round($r * 0.45 + 95)));
	$b2 = min(250, max(145, (int)round($g * 0.55 + 150)));
	$soft2 = sprintf('#%02x%02x%02x', (int)round($r2 * 0.13 + 221.85), (int)round($g2 * 0.13 + 221.85), (int)round($b2 * 0.13 + 221.85));
	$inline_style = sprintf(
		' style="--nb-accent:#%s;--nb-on:%s;--nb-bg:linear-gradient(90deg,%s 0%%,%s 100%%);--nb-bg-dark:linear-gradient(90deg,rgba(%d,%d,%d,0.18) 0%%,rgba(%d,%d,%d,0.16) 100%%);"',
		strtolower($raw_hex),
		$on,
		$soft,
		$soft2,
		$r, $g, $b,
		$r2, $g2, $b2
	);
}

$target_attr = $open_new_tab ? ' target="_blank" rel="noopener noreferrer"' : '';
$item_count = count($items);
$items_html = '';

foreach ($items as $idx => $item)
{
	$safe_badge = htmlspecialchars($item['badge'], ENT_QUOTES, 'UTF-8');
	$safe_text = htmlspecialchars($item['text'], ENT_QUOTES, 'UTF-8');

	if ($item['url'] !== '')
	{
		$safe_url = htmlspecialchars($item['url'], ENT_QUOTES, 'UTF-8');
		$msg_html = '<a href="' . $safe_url . '" class="nb-link"' . $target_attr . '>' . $safe_text . '</a>';
	}
	else
	{
		$msg_html = '<span class="nb-text">' . $safe_text . '</span>';
	}

	$active_class = ($idx === 0) ? ' is-active' : '';
	$aria_hidden = ($idx === 0) ? 'false' : 'true';

	$items_html .= '<div class="nb-item' . $active_class . '" data-nb-index="' . $idx . '" aria-hidden="' . $aria_hidden . '">'
		. '<span class="nb-badge">' . $safe_badge . '</span>'
		. '<div class="nb-viewport"><div class="nb-track">' . $msg_html . '</div></div>'
		. '</div>';
}

$controls_html = '';
if ($item_count > 1)
{
	$controls_html = '<div class="nb-controls">'
		. '<button type="button" class="nb-nav-btn nb-prev" data-nb-dir="prev" aria-label="이전 공지">'
		. '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6" /></svg>'
		. '</button>'
		. '<button type="button" class="nb-counter" id="nbCounter" data-nb-dir="next" aria-label="다음 공지로 넘기기">1/' . $item_count . '</button>'
		. '<button type="button" class="nb-nav-btn nb-next" data-nb-dir="next" aria-label="다음 공지">'
		. '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6" /></svg>'
		. '</button>'
		. '</div>';
}

$close_html = '';
if ($dismiss_mode !== 'none')
{
	$close_html = '<button type="button" class="nb-close" id="nbCloseBtn" aria-label="공지 닫기">'
		. '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">'
		. '<line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />'
		. '</svg></button>';
}

$has_custom_color = ($inline_style !== '') ? 'Y' : 'N';
$bar_classes = 'nb-bar nb-effect-' . $rotation_effect
	. ($item_count > 1 ? ' has-multi' : '')
	. ($dismiss_mode === 'none' ? ' no-close' : '');

$bar_html = '<div class="' . $bar_classes . '" id="nbNoticeBar" role="region" aria-label="사이트 공지"'
	. ' data-notice-id="' . $notice_id . '"'
	. ' data-dismiss-mode="' . $dismiss_mode . '"'
	. ' data-custom-color="' . $has_custom_color . '"'
	. ' data-marquee-mode="' . $marquee_mode . '"'
	. ' data-marquee-speed="' . $marquee_speed . '"'
	. ' data-rotation-interval="' . $rotation_interval . '"'
	. ' data-notice-count="' . $item_count . '"'
	. $inline_style . '>'
	. '<div class="nb-inner">'
	. '<div class="nb-stage" aria-live="polite">' . $items_html . '</div>'
	. '<div class="nb-actions">' . $controls_html . $close_html . '</div>'
	. '</div></div>';

Context::addBodyHeader($bar_html);
