'use strict';

// DOM要素の取得
const fileInput = document.getElementById('fileInput');
const importButton = document.getElementById('importButton');
const clearButton = document.getElementById('clearButton');
const exportButton = document.getElementById('exportButton');
const importStatus = document.getElementById('importStatus');
const itemCount = document.getElementById('itemCount');
const previewArea = document.getElementById('previewArea');

// ページ読み込み時に現在のデータを表示
document.addEventListener('DOMContentLoaded', loadCurrentData);

// インポートボタンのクリックイベント
importButton.addEventListener('click', handleImport);

// クリアボタンのクリックイベント
clearButton.addEventListener('click', handleClear);

// エクスポートボタンのクリックイベント
exportButton.addEventListener('click', handleExport);

/**
 * 現在保存されているデータを読み込んで表示
 */
function loadCurrentData() {
    chrome.storage.local.get(['boothItemIdList'], (result) => {
        const idList = result.boothItemIdList || [];
        updateDisplay(idList);
    });
}

/**
 * 表示を更新
 */
function updateDisplay(idList) {
    itemCount.textContent = idList.length.toLocaleString();

    // プレビュー表示（最初の100件）
    const preview = idList.slice(0, 100).join(', ');
    if (idList.length > 100) {
        previewArea.value = preview + '\n\n... 他 ' + (idList.length - 100) + ' 件';
    } else {
        previewArea.value = preview;
    }
}

/**
 * JSONファイルからBoothIDを抽出
 */
function extractBoothIds(jsonData) {
    const ids = new Set();

    // 再帰的にboothItemIdを探す関数
    function findBoothIds(obj) {
        if (!obj || typeof obj !== 'object') {
            return;
        }

        // 配列の場合
        if (Array.isArray(obj)) {
            obj.forEach(item => findBoothIds(item));
            return;
        }

        // オブジェクトの場合
        for (const key in obj) {
            if (key === 'boothItemId' && typeof obj[key] === 'number') {
                ids.add(obj[key]);
            } else {
                findBoothIds(obj[key]);
            }
        }
    }

    findBoothIds(jsonData);
    return Array.from(ids);
}

/**
 * ファイルインポート処理
 */
async function handleImport() {
    const files = fileInput.files;

    if (!files || files.length === 0) {
        showStatus('ファイルを選択してください', 'error');
        return;
    }

    showStatus('インポート中...', 'info');

    try {
        const allIds = new Set();

        // 既存のIDを読み込む
        const result = await chrome.storage.local.get(['boothItemIdList']);
        const existingIds = result.boothItemIdList || [];
        existingIds.forEach(id => allIds.add(id));

        // 各ファイルを処理
        for (const file of files) {
            try {
                const content = await readFileAsText(file);
                const jsonData = JSON.parse(content);
                const newIds = extractBoothIds(jsonData);

                newIds.forEach(id => allIds.add(id));

                console.log(`${file.name} から ${newIds.length} 件のIDを抽出しました`);
            } catch (error) {
                console.error(`${file.name} の処理中にエラー:`, error);
                showStatus(`エラー: ${file.name} を処理できませんでした`, 'error');
                return;
            }
        }

        const finalIdList = Array.from(allIds).sort((a, b) => a - b);

        // Storageに保存
        await chrome.storage.local.set({ boothItemIdList: finalIdList });

        updateDisplay(finalIdList);
        showStatus(
            `インポート完了！合計 ${finalIdList.length.toLocaleString()} 件のBooth IDが登録されました`,
            'success'
        );

        // ファイル選択をクリア
        fileInput.value = '';

    } catch (error) {
        console.error('インポートエラー:', error);
        showStatus('インポート中にエラーが発生しました: ' + error.message, 'error');
    }
}

/**
 * ファイルをテキストとして読み込む
 */
function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(new Error('ファイルの読み込みに失敗しました'));
        reader.readAsText(file);
    });
}

/**
 * すべてのデータをクリア
 */
async function handleClear() {
    if (!confirm('本当にすべてのBooth IDを削除しますか？この操作は取り消せません。')) {
        return;
    }

    try {
        await chrome.storage.local.set({ boothItemIdList: [] });
        updateDisplay([]);
        showStatus('すべてのデータをクリアしました', 'success');
    } catch (error) {
        console.error('クリアエラー:', error);
        showStatus('クリア中にエラーが発生しました', 'error');
    }
}

/**
 * IDリストをJSONファイルとしてエクスポート
 */
async function handleExport() {
    try {
        const result = await chrome.storage.local.get(['boothItemIdList']);
        const idList = result.boothItemIdList || [];

        if (idList.length === 0) {
            showStatus('エクスポートするデータがありません', 'error');
            return;
        }

        const dataStr = JSON.stringify(idList, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `booth-ids-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showStatus('エクスポートが完了しました', 'success');
    } catch (error) {
        console.error('エクスポートエラー:', error);
        showStatus('エクスポート中にエラーが発生しました', 'error');
    }
}

/**
 * ステータスメッセージを表示
 */
function showStatus(message, type = 'info') {
    importStatus.textContent = message;
    importStatus.className = `status ${type}`;

    // 成功メッセージは5秒後に消す
    if (type === 'success') {
        setTimeout(() => {
            importStatus.textContent = '';
            importStatus.className = 'status';
        }, 5000);
    }
}
