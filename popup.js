'use strict';

// DOM要素の取得
const modeHide = document.getElementById('modeHide');
const modeMark = document.getElementById('modeMark');
const itemCount = document.getElementById('itemCount');
const openOptionsButton = document.getElementById('openOptions');
const statusElement = document.getElementById('status');

// ページ読み込み時に現在の設定を読み込む
document.addEventListener('DOMContentLoaded', loadSettings);

// ラジオボタンの変更イベント
modeHide.addEventListener('change', handleModeChange);
modeMark.addEventListener('change', handleModeChange);

// 詳細設定を開くボタン
openOptionsButton.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
});

/**
 * 現在の設定を読み込んで表示
 */
async function loadSettings() {
    try {
        const result = await chrome.storage.local.get(['displayMode', 'boothItemIdList']);

        // 表示モードの読み込み（デフォルトは'mark'）
        const displayMode = result.displayMode || 'mark';

        if (displayMode === 'hide') {
            modeHide.checked = true;
        } else {
            modeMark.checked = true;
        }

        // 登録ID数の表示
        const idList = result.boothItemIdList || [];
        itemCount.textContent = idList.length.toLocaleString();

    } catch (error) {
        console.error('設定の読み込みエラー:', error);
        showStatus('設定の読み込みに失敗しました', 'error');
    }
}

/**
 * 表示モードの変更を処理
 */
async function handleModeChange(event) {
    const selectedMode = event.target.value;

    try {
        // 設定を保存
        await chrome.storage.local.set({ displayMode: selectedMode });

        // 成功メッセージを表示
        const modeText = selectedMode === 'hide' ? '非表示モード' : '所持済みマークモード';
        showStatus(`${modeText}に変更しました`, 'success');

        // 現在開いているBoothページに変更を通知
        notifyContentScripts(selectedMode);

    } catch (error) {
        console.error('設定の保存エラー:', error);
        showStatus('設定の保存に失敗しました', 'error');
    }
}

/**
 * コンテンツスクリプトに変更を通知
 */
async function notifyContentScripts(displayMode) {
    try {
        const tabs = await chrome.tabs.query({ url: 'https://booth.pm/ja/browse/*' });

        for (const tab of tabs) {
            try {
                await chrome.tabs.sendMessage(tab.id, {
                    type: 'displayModeChanged',
                    displayMode: displayMode
                });
            } catch (error) {
                // タブがまだコンテンツスクリプトを読み込んでいない場合は無視
                console.log('コンテンツスクリプトへの通知をスキップ:', tab.id);
            }
        }
    } catch (error) {
        console.error('コンテンツスクリプトへの通知エラー:', error);
    }
}

/**
 * ステータスメッセージを表示
 */
function showStatus(message, type = 'info') {
    statusElement.textContent = message;
    statusElement.className = `status ${type}`;
    statusElement.style.display = 'block';

    // 成功メッセージは3秒後に消す
    if (type === 'success') {
        setTimeout(() => {
            statusElement.style.display = 'none';
        }, 3000);
    }
}
