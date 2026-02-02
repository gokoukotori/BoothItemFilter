'use strict';

/**
 * 商品詳細ページで所持済みマークを表示
 */
const checkItemOwnership = async () => {
    try {
        // URLから商品IDを取得
        const url = window.location.href;
        const match = url.match(/\/items\/(\d+)/);

        if (!match || !match[1]) {
            console.log('商品IDを取得できませんでした');
            return;
        }

        const itemId = Number(match[1]);
        console.log(`商品ID ${itemId} をチェック中...`);

        // chrome.storageからIDリストと表示モードを取得
        const result = await chrome.storage.local.get(['boothItemIdList', 'displayMode']);
        const boothItemIdlist = result.boothItemIdList || [];
        const displayMode = result.displayMode || 'mark';

        if (boothItemIdlist.length === 0) {
            console.log('Booth IDリストが空です。設定画面からJSONファイルをインポートしてください。');
            return;
        }

        // IDリストを高速検索用のSetに変換
        const idSet = new Set(boothItemIdlist);

        // 所持済みかチェック
        if (idSet.has(itemId)) {
            console.log(`商品ID ${itemId} は所持済みです`);
            // 商品個別画面は表示モードに関わらず、所持済みマークを追加
            addOwnedMarkToItemPage();
        } else {
            console.log(`商品ID ${itemId} は未所持です`);
        }

    } catch (error) {
        console.error('商品所持チェックエラー:', error);
    }
};

/**
 * 商品詳細ページに所持済みマークを追加
 */
function addOwnedMarkToItemPage() {
    // すでにトーストが表示されている場合はスキップ
    if (document.querySelector('.booth-item-owned-toast')) {
        return;
    }

    // 右下にトースト通知を表示
    showOwnedToast();
}

/**
 * 所持済みトースト通知を表示
 */
function showOwnedToast() {
    // トーストを作成
    const toast = document.createElement('div');
    toast.className = 'booth-item-owned-toast';

    const icon = document.createElement('span');
    icon.className = 'booth-item-owned-toast-icon';
    icon.textContent = '✓';

    const text = document.createElement('span');
    text.className = 'booth-item-owned-toast-text';
    text.textContent = 'この商品は所持済みです';

    const closeButton = document.createElement('button');
    closeButton.className = 'booth-item-owned-toast-close';
    closeButton.textContent = '×';
    closeButton.setAttribute('aria-label', '閉じる');

    toast.appendChild(icon);
    toast.appendChild(text);
    toast.appendChild(closeButton);

    // bodyに追加
    document.body.appendChild(toast);

    // 少し遅延させてアニメーション開始
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);

    // 閉じるボタンのイベント
    closeButton.addEventListener('click', () => {
        hideToast(toast);
    });

    console.log('所持済みトースト通知を表示しました');
}

/**
 * トーストを非表示にして削除
 */
function hideToast(toast) {
    if (!toast || !document.body.contains(toast)) {
        return;
    }

    toast.classList.remove('show');
    toast.classList.add('hide');

    // アニメーション終了後に削除
    setTimeout(() => {
        if (document.body.contains(toast)) {
            document.body.removeChild(toast);
        }
    }, 300);
}

/**
 * 所持済みトーストを削除
 */
function removeOwnedMark() {
    const toast = document.querySelector('.booth-item-owned-toast');
    if (toast) {
        hideToast(toast);
        console.log('所持済みトーストを削除しました');
    }
}

/**
 * 表示モード変更時の処理
 */
function handleDisplayModeChange(newMode) {
    console.log(`表示モードが変更されました: ${newMode}`);

    // 既存のマークを削除
    removeOwnedMark();

    // ページをリロード（新しいモードで再チェック）
    location.reload();
}

// ページ読み込み後に実行
window.addEventListener('load', checkItemOwnership, false);

// ストレージの変更を監視
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
        if (changes.boothItemIdList) {
            console.log('Booth IDリストが更新されました。ページをリロードしてください。');
            // IDリストが変更されたら再チェック
            location.reload();
        }
        if (changes.displayMode) {
            handleDisplayModeChange(changes.displayMode.newValue);
        }
    }
});

// ポップアップからのメッセージを受信
chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'displayModeChanged') {
        handleDisplayModeChange(message.displayMode);
    }
});
