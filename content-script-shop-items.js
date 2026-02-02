'use strict';

/**
 * chrome.storageからBoothIDリストと表示モードを取得して商品をフィルタリング
 */
const filterBoothItems = async () => {
    try {
        // chrome.storageからIDリストと表示モードを取得
        const result = await chrome.storage.local.get(['boothItemIdList', 'displayMode']);
        const boothItemIdlist = result.boothItemIdList || [];
        const displayMode = result.displayMode || 'mark'; // デフォルトはマーク表示

        if (boothItemIdlist.length === 0) {
            console.log('Booth IDリストが空です。設定画面からJSONファイルをインポートしてください。');
            return;
        }

        console.log(`${boothItemIdlist.length}件のBooth IDでフィルタリングを開始 (モード: ${displayMode})`);

        const cards = document.getElementsByClassName("js-mount-point-shop-item-card contents");
        let processedCount = 0;

        // IDリストを高速検索用のSetに変換
        const idSet = new Set(boothItemIdlist);

        if (displayMode === 'hide') {
            // 非表示モード: 商品を削除
            for (let index = cards.length - 1; index >= 0; index--) {
                const element = cards[index];
                const productUrl = JSON.parse(element.getAttribute("data-item")).url;
                const productId = productUrl.split('/').pop();
                if (productId && idSet.has(Number(productId))) {
                    console.log(`商品ID ${productId} を削除`);
                    element.remove();
                    processedCount++;
                }
            }
            console.log(`フィルタリング完了: ${processedCount}件の商品を非表示にしました`);
        } else {
            // マーク表示モード: 所持済みラベルを追加
            for (let index = 0; index < cards.length; index++) {
                const element = cards[index];
                const productUrl = JSON.parse(element.getAttribute("data-item")).url;
                const productId = productUrl.split('/').pop();
                if (productId && idSet.has(Number(productId))) {
                    // すでにマークが付いている場合はスキップ
                    if (!element.classList.contains('booth-owned-item')) {
                        console.log(`商品ID ${productId} に所持済みマークを追加`);
                        addOwnedMark(element);
                        processedCount++;
                    }
                }
            }
            console.log(`フィルタリング完了: ${processedCount}件の商品にマークを追加しました`);
        }

    } catch (error) {
        console.error('Booth商品フィルタリングエラー:', error);
    }
};

/**
 * 商品カードに所持済みマークを追加
 */
function addOwnedMark(cardElement) {
    // カードにクラスを追加
    cardElement.childNodes[0].classList.add('booth-owned-item');

    // 所持済みラベルを作成
    const ownedBadge = document.createElement('div');
    ownedBadge.className = 'booth-owned-badge';
    ownedBadge.textContent = '所持済み';

    // カードの最初の子要素として挿入
    cardElement.childNodes[0].insertBefore(ownedBadge, cardElement.childNodes[0].firstChild);
}

/**
 * 所持済みマークをすべて削除
 */
function removeAllOwnedMarks() {
    const markedCards = document.querySelectorAll('.booth-owned-item');
    markedCards.forEach(card => {
        card.classList.remove('booth-owned-item');
        const badge = card.querySelector('.booth-owned-badge');
        if (badge) {
            badge.remove();
        }
    });
}

/**
 * 表示モード変更時の処理
 */
function handleDisplayModeChange(newMode) {
    console.log(`表示モードが変更されました: ${newMode}`);

    // 既存のマークを削除
    removeAllOwnedMarks();

    // ページをリロード（新しいモードで再フィルタリング）
    location.reload();
}

// ページ読み込み後に実行
window.addEventListener('load', () => {
    filterBoothItems();
}, false);

// ストレージの変更を監視
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
        if (changes.boothItemIdList) {
            console.log('Booth IDリストが更新されました。ページをリロードしてください。');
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