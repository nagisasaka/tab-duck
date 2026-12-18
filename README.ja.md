[English](README.md) | 日本語

<h1 align="center">
  <img src="extension/icons/standby-128.png" width="84" alt=""><br>
  Tab Duck
</h1>

<p align="center"><strong>Chrome のタブで使える自動ダッキング</strong></p>

<p align="center">
  <a href="https://github.com/nagisasaka/tab-duck/actions/workflows/tests.yml"><img alt="Tests" src="https://github.com/nagisasaka/tab-duck/actions/workflows/tests.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/nagisasaka/tab-duck/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/nagisasaka/tab-duck?label=release&amp;color=087b53"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-087b53"></a>
  <a href="extension/manifest.json"><img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-52665e"></a>
</p>

Chrome の別のタブから音が流れると、あらかじめ指定したタブの音量だけが自動で下がります。指定していないタブの音がすべて止まると、元の音量に滑らかに戻ります。

<p align="center">🔊 Sound on · 24 seconds</p>

https://github.com/user-attachments/assets/5018bed3-9b0e-40c6-a3d8-03bf21aad6ea

## インストール

**[Chrome に追加（無料）](https://chromewebstore.google.com/detail/tab-duck/nncdlnbddjobnmghgliofojihcefnlgl)**

パソコン版 Chrome 116 以降が必要です。

### このレポジトリからの手動インストール

1. [Releases](https://github.com/nagisasaka/tab-duck/releases/latest) から `tab-duck-*.zip` をダウンロードし、任意のフォルダーに展開します。展開したフォルダーは残してください。
2. パソコン版 Chrome 116 以降で `chrome://extensions` を開き、**デベロッパー モード**をオンにします。
3. **パッケージ化されていない拡張機能を読み込む** をクリックし、`manifest.json` があるフォルダーを選びます。


## 使い方

Tab Duck をツールバーに固定します。音量を下げたいタブを開き、ツールバーのアヒルをクリックします。次のどちらか、または両方を選びます。

<p align="center">
  <picture>
    <source media="(max-width: 540px)" srcset="docs/popup.png">
    <img src="docs/controls.png" width="792" alt="登録したラジオサイトの音量を通常の 10% に下げているときの Tab Duck のポップアップ">
  </picture>
</p>

- **Duck this tab** でタブ全体を指定します。ページを移動しても有効で、タブを閉じるか Chrome を再起動すると解除されます。
- **Always duck this site** は、そのサイトへのアクセスを許可すると、再起動後も対応プレーヤーに自動適用されます。スキーム・ホスト・ポートがすべて一致するページが対象です。

同じタブで両方を選んでも、音量は二重に下がりません。同じ Chrome プロファイルなら、ウィンドウをまたいで複数のタブやサイトを指定できます。指定済みのタブやミュート中のタブの音には反応しません。

**Ducked volume** で減衰時の音量（元の音量の 10%、−20 dB）、**Attack** で音量を下げる時間（400 ms）、**Release** で元に戻す時間（750 ms）を設定します。変更はすぐに保存されます。

**×** で指定を個別に解除できます。右上のスイッチで指定を残したまま一時停止できます。

<img src="extension/icons/standby-24.png" width="20" alt=""> 待機中 · <img src="extension/icons/ducking-24.png" width="20" alt=""> 減衰中 · <img src="extension/icons/disabled-24.png" width="20" alt=""> 無効

## 制約とプライバシー

サイトの自動適用は、ページ本体のアクセス可能な音声・動画要素に対応します。埋め込み、保護されたコンテンツ、独自プレーヤーなどには効かない場合があります。再生元の切り替え後に音が出なくなったら、サイト登録を解除し、ページを再読み込みして **Duck this tab** を使ってください。音が止まったことを Chrome が検知するまで少し時間がかかることがあります。

音声処理は Chrome 内で完結します。録音や外部通信は行わず、プレーヤー自体の音量設定も変更しません。[プライバシーポリシー（英語）](PRIVACY.md)

## ビルドとテスト

`extension/` はそのまま Chrome に読み込めます。ビルドとテストはリポジトリのルートで実行します。追加パッケージは不要です。

- `python3 scripts/build.py`（Python 3.10 以降）で、`dist/` に展開済みフォルダーと配布用 ZIP を作成します。
- `npm test`（Node.js 24）で、タブの選択、減衰の判定、設定、フェードの単体テストを実行します。

[MIT](LICENSE) · Felix C. Order 氏の [Music Duck](https://github.com/negentropi/music-duck) を参考に開発しました。
