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

$notice_text = isset($addon_info->notice_text) ? trim((string)$addon_info->notice_text) : '';
if ($notice_text === '')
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

$notice_bar_rendered = true;

// 정적 CSS / JS 로드
Context::loadFile(array('./addons/notice_bar/css/notice.css', '', '', null), true);
Context::loadFile(array('./addons/notice_bar/js/notice.js', 'body', '', null), true);

$badge_text = (isset($addon_info->badge_text) && trim((string)$addon_info->badge_text) !== '')
	? trim((string)$addon_info->badge_text)
	: 'NOTICE';
$notice_url = isset($addon_info->notice_url) ? trim((string)$addon_info->notice_url) : '';
$open_new_tab = (isset($addon_info->open_new_tab) && $addon_info->open_new_tab === 'Y');
$dismiss_mode = !empty($addon_info->dismiss_mode) ? (string)$addon_info->dismiss_mode : 'session';
if (!in_array($dismiss_mode, array('session', 'day', 'none'), true))
{
	$dismiss_mode = 'session';
}

$notice_id = substr(md5($badge_text . '|' . $notice_text . '|' . $notice_url), 0, 10);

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

$safe_badge = htmlspecialchars($badge_text, ENT_QUOTES, 'UTF-8');
$safe_text = htmlspecialchars($notice_text, ENT_QUOTES, 'UTF-8');

if ($notice_url !== '')
{
	$safe_url = htmlspecialchars($notice_url, ENT_QUOTES, 'UTF-8');
	$target_attr = $open_new_tab ? ' target="_blank" rel="noopener noreferrer"' : '';
	$content_html = '<a href="' . $safe_url . '" class="nb-link"' . $target_attr . '>' . $safe_text . '</a>';
}
else
{
	$content_html = '<span class="nb-text">' . $safe_text . '</span>';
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
$bar_html = '<div class="nb-bar" id="nbNoticeBar" role="region" aria-label="사이트 공지"'
	. ' data-notice-id="' . $notice_id . '"'
	. ' data-dismiss-mode="' . $dismiss_mode . '"'
	. ' data-custom-color="' . $has_custom_color . '"'
	. $inline_style . '>'
	. '<div class="nb-inner">'
	. '<span class="nb-badge">' . $safe_badge . '</span>'
	. $content_html
	. $close_html
	. '</div></div>';

Context::addBodyHeader($bar_html);
