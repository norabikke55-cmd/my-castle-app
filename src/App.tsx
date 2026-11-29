import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  collection, onSnapshot, doc, deleteDoc, setDoc
} from 'firebase/firestore';
import {
  Search, Calendar, Trash2, Plus, Star, X, Settings,
  Edit3, MapPin, Download, ExternalLink,
  Loader2, ArrowUp, ArrowDown, LayoutList, Flag, Map,
  Camera, XCircle, Heart, CheckCircle, Sword
, BarChart2 } from 'lucide-react';
import { db, appId } from "./firebase";

// ─── 定数 ──────────────────────────────────────────────
const FIXED_USER_ID = "toshiyuki";

type PageType = "list" | "prefecture" | "map" | "wishlist" | "stats";
type RecordType = "castle" | "battlefield";
type WishPriority = "高" | "中" | "低";
type WishSortKey = "pref" | "priority";

const PREF_ORDER = [
  "北海道","青森県","岩手県","宮城県","秋田県","山形県","福島県",
  "茨城県","栃木県","群馬県","埼玉県","千葉県","東京都","神奈川県",
  "新潟県","富山県","石川県","福井県","山梨県","長野県","岐阜県","静岡県","愛知県",
  "三重県","滋賀県","京都府","大阪府","兵庫県","奈良県","和歌山県",
  "鳥取県","島根県","岡山県","広島県","山口県",
  "徳島県","香川県","愛媛県","高知県",
  "福岡県","佐賀県","長崎県","熊本県","大分県","宮崎県","鹿児島県","沖縄県"
];

const PREF_COORDS: Record<string, [number, number]> = {
  "北海道":[43.064,141.347],"青森県":[40.824,140.740],"岩手県":[39.703,141.153],
  "宮城県":[38.269,140.872],"秋田県":[39.719,140.102],"山形県":[38.240,140.363],
  "福島県":[37.750,140.468],"茨城県":[36.342,140.447],"栃木県":[36.566,139.883],
  "群馬県":[36.391,139.060],"埼玉県":[35.857,139.649],"千葉県":[35.605,140.123],
  "東京都":[35.690,139.692],"神奈川県":[35.447,139.642],"新潟県":[37.902,139.023],
  "富山県":[36.695,137.211],"石川県":[36.594,136.626],"福井県":[36.065,136.222],
  "山梨県":[35.664,138.568],"長野県":[36.651,138.181],"岐阜県":[35.391,136.722],
  "静岡県":[34.977,138.383],"愛知県":[35.180,136.907],"三重県":[34.730,136.509],
  "滋賀県":[35.004,135.869],"京都府":[35.021,135.756],"大阪府":[34.686,135.520],
  "兵庫県":[34.691,135.183],"奈良県":[34.685,135.833],"和歌山県":[34.226,135.168],
  "鳥取県":[35.504,134.238],"島根県":[35.472,133.051],"岡山県":[34.661,133.935],
  "広島県":[34.396,132.459],"山口県":[34.186,131.471],"徳島県":[34.066,134.559],
  "香川県":[34.340,134.043],"愛媛県":[33.842,132.766],"高知県":[33.560,133.531],
  "福岡県":[33.607,130.418],"佐賀県":[33.249,130.299],"長崎県":[32.745,129.874],
  "熊本県":[32.790,130.742],"大分県":[33.239,131.613],"宮崎県":[31.911,131.424],
  "鹿児島県":[31.560,130.558],"沖縄県":[26.212,127.681],
};

const PRIORITY_ORDER: Record<WishPriority, number> = { "高": 0, "中": 1, "低": 2 };

// ─── 100名城・続100名城リスト（メモリ内のみ・Firestore容量不使用） ────
type MeijoCategory = "100名城" | "続100名城" | "";

// ─── 100名城・続100名城 正式リスト（日本城郭協会 公式データ）─────
// [no, name, pref] の配列。Setは城名検索用、配列は未訪問カード生成用
type MeijoEntry = { no: number; name: string; pref: string };

const HYAKU_LIST: MeijoEntry[] = [
  {no:1,name:"根室半島チャシ跡群",pref:"北海道"},{no:2,name:"五稜郭",pref:"北海道"},{no:3,name:"松前城",pref:"北海道"},
  {no:4,name:"弘前城",pref:"青森県"},{no:5,name:"根城",pref:"青森県"},
  {no:6,name:"盛岡城",pref:"岩手県"},
  {no:7,name:"多賀城",pref:"宮城県"},{no:8,name:"仙台城",pref:"宮城県"},
  {no:9,name:"久保田城",pref:"秋田県"},
  {no:10,name:"山形城",pref:"山形県"},
  {no:11,name:"二本松城",pref:"福島県"},{no:12,name:"会津若松城",pref:"福島県"},{no:13,name:"白河小峰城",pref:"福島県"},
  {no:14,name:"水戸城",pref:"茨城県"},
  {no:15,name:"足利氏館",pref:"栃木県"},
  {no:16,name:"箕輪城",pref:"群馬県"},{no:17,name:"金山城",pref:"群馬県"},
  {no:18,name:"鉢形城",pref:"埼玉県"},{no:19,name:"川越城",pref:"埼玉県"},
  {no:20,name:"佐倉城",pref:"千葉県"},
  {no:21,name:"江戸城",pref:"東京都"},{no:22,name:"八王子城",pref:"東京都"},
  {no:23,name:"小田原城",pref:"神奈川県"},
  {no:24,name:"武田氏館",pref:"山梨県"},{no:25,name:"甲府城",pref:"山梨県"},
  {no:26,name:"松代城",pref:"長野県"},{no:27,name:"上田城",pref:"長野県"},{no:28,name:"小諸城",pref:"長野県"},{no:29,name:"松本城",pref:"長野県"},{no:30,name:"高遠城",pref:"長野県"},
  {no:31,name:"新発田城",pref:"新潟県"},{no:32,name:"春日山城",pref:"新潟県"},
  {no:33,name:"高岡城",pref:"富山県"},
  {no:34,name:"七尾城",pref:"石川県"},{no:35,name:"金沢城",pref:"石川県"},
  {no:36,name:"丸岡城",pref:"福井県"},{no:37,name:"一乗谷城",pref:"福井県"},
  {no:38,name:"岩村城",pref:"岐阜県"},{no:39,name:"岐阜城",pref:"岐阜県"},
  {no:40,name:"山中城",pref:"静岡県"},{no:41,name:"駿府城",pref:"静岡県"},{no:42,name:"掛川城",pref:"静岡県"},
  {no:43,name:"犬山城",pref:"愛知県"},{no:44,name:"名古屋城",pref:"愛知県"},{no:45,name:"岡崎城",pref:"愛知県"},{no:46,name:"長篠城",pref:"愛知県"},
  {no:47,name:"伊賀上野城",pref:"三重県"},{no:48,name:"松阪城",pref:"三重県"},
  {no:49,name:"小谷城",pref:"滋賀県"},{no:50,name:"彦根城",pref:"滋賀県"},{no:51,name:"安土城",pref:"滋賀県"},{no:52,name:"観音寺城",pref:"滋賀県"},
  {no:53,name:"二条城",pref:"京都府"},
  {no:54,name:"大阪城",pref:"大阪府"},{no:55,name:"千早城",pref:"大阪府"},
  {no:56,name:"竹田城",pref:"兵庫県"},{no:57,name:"篠山城",pref:"兵庫県"},{no:58,name:"明石城",pref:"兵庫県"},{no:59,name:"姫路城",pref:"兵庫県"},{no:60,name:"赤穂城",pref:"兵庫県"},
  {no:61,name:"高取城",pref:"奈良県"},
  {no:62,name:"和歌山城",pref:"和歌山県"},
  {no:63,name:"鳥取城",pref:"鳥取県"},
  {no:64,name:"松江城",pref:"島根県"},{no:65,name:"月山富田城",pref:"島根県"},{no:66,name:"津和野城",pref:"島根県"},
  {no:67,name:"津山城",pref:"岡山県"},{no:68,name:"備中松山城",pref:"岡山県"},{no:69,name:"鬼ノ城",pref:"岡山県"},{no:70,name:"岡山城",pref:"岡山県"},
  {no:71,name:"福山城",pref:"広島県"},{no:72,name:"郡山城",pref:"広島県"},{no:73,name:"広島城",pref:"広島県"},
  {no:74,name:"岩国城",pref:"山口県"},{no:75,name:"萩城",pref:"山口県"},
  {no:76,name:"徳島城",pref:"徳島県"},
  {no:77,name:"高松城",pref:"香川県"},{no:78,name:"丸亀城",pref:"香川県"},
  {no:79,name:"今治城",pref:"愛媛県"},{no:80,name:"湯築城",pref:"愛媛県"},{no:81,name:"松山城",pref:"愛媛県"},{no:82,name:"大洲城",pref:"愛媛県"},{no:83,name:"宇和島城",pref:"愛媛県"},
  {no:84,name:"高知城",pref:"高知県"},
  {no:85,name:"福岡城",pref:"福岡県"},{no:86,name:"大野城",pref:"福岡県"},
  {no:87,name:"名護屋城",pref:"佐賀県"},{no:88,name:"吉野ヶ里",pref:"佐賀県"},{no:89,name:"佐賀城",pref:"佐賀県"},
  {no:90,name:"平戸城",pref:"長崎県"},{no:91,name:"島原城",pref:"長崎県"},
  {no:92,name:"熊本城",pref:"熊本県"},{no:93,name:"人吉城",pref:"熊本県"},
  {no:94,name:"大分府内城",pref:"大分県"},{no:95,name:"岡城",pref:"大分県"},
  {no:96,name:"飫肥城",pref:"宮崎県"},
  {no:97,name:"鹿児島城",pref:"鹿児島県"},
  {no:98,name:"今帰仁城",pref:"沖縄県"},{no:99,name:"中城城",pref:"沖縄県"},{no:100,name:"首里城",pref:"沖縄県"},
];

const ZOKU_LIST: MeijoEntry[] = [
  {no:101,name:"志苔館",pref:"北海道"},{no:102,name:"上ノ国勝山館",pref:"北海道"},
  {no:103,name:"浪岡城",pref:"青森県"},
  {no:104,name:"九戸城",pref:"岩手県"},
  {no:105,name:"白石城",pref:"宮城県"},
  {no:106,name:"脇本城",pref:"秋田県"},{no:107,name:"秋田城",pref:"秋田県"},
  {no:108,name:"鶴ヶ岡城",pref:"山形県"},{no:109,name:"米沢城",pref:"山形県"},
  {no:110,name:"三春城",pref:"福島県"},{no:111,name:"向羽黒山城",pref:"福島県"},
  {no:112,name:"笠間城",pref:"茨城県"},{no:113,name:"土浦城",pref:"茨城県"},
  {no:114,name:"唐沢山城",pref:"栃木県"},
  {no:115,name:"名胡桃城",pref:"群馬県"},{no:116,name:"沼田城",pref:"群馬県"},{no:117,name:"岩櫃城",pref:"群馬県"},
  {no:118,name:"忍城",pref:"埼玉県"},{no:119,name:"杉山城",pref:"埼玉県"},{no:120,name:"菅谷館",pref:"埼玉県"},
  {no:121,name:"本佐倉城",pref:"千葉県"},{no:122,name:"大多喜城",pref:"千葉県"},
  {no:123,name:"滝山城",pref:"東京都"},{no:124,name:"品川台場",pref:"東京都"},
  {no:125,name:"小机城",pref:"神奈川県"},{no:126,name:"石垣山城",pref:"神奈川県"},
  {no:127,name:"新府城",pref:"山梨県"},{no:128,name:"要害山城",pref:"山梨県"},
  {no:129,name:"龍岡城",pref:"長野県"},{no:130,name:"高島城",pref:"長野県"},
  {no:131,name:"村上城",pref:"新潟県"},{no:132,name:"高田城",pref:"新潟県"},{no:133,name:"鮫ケ尾城",pref:"新潟県"},
  {no:134,name:"富山城",pref:"富山県"},{no:135,name:"増山城",pref:"富山県"},
  {no:136,name:"鳥越城",pref:"石川県"},
  {no:137,name:"福井城",pref:"福井県"},{no:138,name:"越前大野城",pref:"福井県"},{no:139,name:"佐柿国吉城",pref:"福井県"},{no:140,name:"玄蕃尾城",pref:"福井県"},
  {no:141,name:"郡上八幡城",pref:"岐阜県"},{no:142,name:"苗木城",pref:"岐阜県"},{no:143,name:"美濃金山城",pref:"岐阜県"},{no:144,name:"大垣城",pref:"岐阜県"},
  {no:145,name:"興国寺城",pref:"静岡県"},{no:146,name:"諏訪原城",pref:"静岡県"},{no:147,name:"高天神城",pref:"静岡県"},{no:148,name:"浜松城",pref:"静岡県"},
  {no:149,name:"小牧山城",pref:"愛知県"},{no:150,name:"古宮城",pref:"愛知県"},{no:151,name:"吉田城",pref:"愛知県"},
  {no:152,name:"津城",pref:"三重県"},{no:153,name:"多気北畠氏城館",pref:"三重県"},{no:154,name:"田丸城",pref:"三重県"},{no:155,name:"赤木城",pref:"三重県"},
  {no:156,name:"鎌刃城",pref:"滋賀県"},{no:157,name:"八幡山城",pref:"滋賀県"},
  {no:158,name:"福知山城",pref:"京都府"},
  {no:159,name:"芥川山城",pref:"大阪府"},{no:160,name:"飯盛城",pref:"大阪府"},{no:161,name:"岸和田城",pref:"大阪府"},
  {no:162,name:"出石城・有子山城",pref:"兵庫県"},{no:163,name:"黒井城",pref:"兵庫県"},{no:164,name:"洲本城",pref:"兵庫県"},
  {no:165,name:"大和郡山城",pref:"奈良県"},{no:166,name:"宇陀松山城",pref:"奈良県"},
  {no:167,name:"新宮城",pref:"和歌山県"},
  {no:168,name:"若桜鬼ケ城",pref:"鳥取県"},{no:169,name:"米子城",pref:"鳥取県"},
  {no:170,name:"浜田城",pref:"島根県"},
  {no:171,name:"備中高松城",pref:"岡山県"},
  {no:172,name:"三原城",pref:"広島県"},{no:173,name:"新高山城",pref:"広島県"},
  {no:174,name:"大内氏館・高嶺城",pref:"山口県"},
  {no:175,name:"勝瑞城",pref:"徳島県"},{no:176,name:"一宮城",pref:"徳島県"},
  {no:177,name:"引田城",pref:"香川県"},
  {no:178,name:"能島城",pref:"愛媛県"},{no:179,name:"河後森城",pref:"愛媛県"},
  {no:180,name:"岡豊城",pref:"高知県"},
  {no:181,name:"小倉城",pref:"福岡県"},{no:182,name:"水城",pref:"福岡県"},{no:183,name:"久留米城",pref:"福岡県"},{no:184,name:"基肄城",pref:"福岡県"},
  {no:185,name:"唐津城",pref:"佐賀県"},
  {no:186,name:"金田城",pref:"長崎県"},{no:187,name:"福江城",pref:"長崎県"},{no:188,name:"原城",pref:"長崎県"},
  {no:189,name:"鞠智城",pref:"熊本県"},{no:190,name:"八代城",pref:"熊本県"},
  {no:191,name:"中津城",pref:"大分県"},{no:192,name:"角牟礼城",pref:"大分県"},{no:193,name:"臼杵城",pref:"大分県"},{no:194,name:"佐伯城",pref:"大分県"},
  {no:195,name:"延岡城",pref:"宮崎県"},{no:196,name:"佐土原城",pref:"宮崎県"},
  {no:197,name:"志布志城",pref:"鹿児島県"},{no:198,name:"知覧城",pref:"鹿児島県"},
  {no:199,name:"座喜味城",pref:"沖縄県"},{no:200,name:"勝連城",pref:"沖縄県"},
];

// Setはdetect用（高速照合）
const HYAKU_MEIJO = new Set(HYAKU_LIST.map(e => e.name));
const ZOKU_MEIJO  = new Set(ZOKU_LIST.map(e => e.name));

// 現存12天守
const GENZON_TENSHU = new Set([
  // 国宝（5城）
  "松本城","犬山城","彦根城","姫路城","松江城",
  // 重要文化財（7城）
  "弘前城","丸岡城","備中松山城","丸亀城","松山城","宇和島城","高知城",
]);
// 別名対応
const MEIJO_ALIAS: Record<string, string> = {
  "躑躅ヶ崎館": "武田氏館", "青葉城": "仙台城", "鶴ヶ城": "会津若松城",
  "小峰城": "白河小峰城", "稲葉山城": "岐阜城", "金亀城": "彦根城",
  "白鷺城": "姫路城", "烏城": "岡山城", "鯉城": "広島城",
  "銀杏城": "熊本城", "鶴丸城": "鹿児島城",
};



// 名城区分を判定（城名で自動マッチング）
const detectMeijo = (name: string): MeijoCategory => {
  if (!name) return "";
  const trimmed = name.replace(/\s/g, "");
  const canonical = MEIJO_ALIAS[trimmed] || trimmed;
  if (HYAKU_MEIJO.has(canonical)) return "100名城";
  if (ZOKU_MEIJO.has(canonical)) return "続100名城";
  return "";
};

const PRIORITY_STYLE: Record<WishPriority, string> = {
  "高": "bg-rose-50 text-rose-700 border-rose-200",
  "中": "bg-amber-50 text-amber-700 border-amber-200",
  "低": "bg-stone-50 text-stone-500 border-stone-200",
};

const stableHash = (str: string): number => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return h;
};

// ① 五十音順ソート用comparator
// ─── 城跡データ（OpenStreetMap）／現在地周辺表示用 ─────────────
// 城跡データは public/osm-castles.json（© OpenStreetMap contributors）
type OsmCastle = { name: string; lat: number; lng: number; pref: string; conf: "A" | "C"; meijo?: string };
type NearbyKind = "wish" | "meijo" | "osm";
type SearchOrigin = { lat: number; lng: number; mode: "gps" | "map" };
type NearbyItem = {
  key: string; kind: NearbyKind; name: string; pref: string;
  lat: number; lng: number; km: number;
  badge: string; conf?: "A" | "C"; meijo?: string; wish?: any;
};
const distKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.pow(Math.sin(dLat / 2), 2) +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.pow(Math.sin(dLng / 2), 2);
  return 2 * R * Math.asin(Math.sqrt(h));
};
const formatDist = (km: number): string => km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`;
// 城名の照合用（ヶ/ケの表記ゆれ、跡・址などの語尾を吸収）
const normCastleName = (s: string): string =>
  (s || "").replace(/[\s　]/g, "").replace(/[ヶヵ]/g, "ケ").replace(/(跡|址|阯|趾)$/, "");
const escapeHtml = (s: string): string =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const zoomForRadius = (km: number): number => (km <= 5 ? 13 : km <= 10 ? 12 : km <= 20 ? 11 : 10);
const todayLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// 全国Q地図（https://qchizu.jp/）で、基盤地図情報(標高)1mメッシュ(DEM1A)の赤色立体地図を開くURL。
// ※ レイヤー名に年（2026）が入っているため、Q地図側で更新されたらここだけ直す。
const QCHIZU_RRIM_LAYER = "03_dem_52_gsi_all_2026_1_01_dem2rrim";
const qchizuRrimUrl = (lat: number, lng: number, zoom = 16): string =>
  `https://qchizu.jp/maps/#${zoom}/${lat.toFixed(6)}/${lng.toFixed(6)}/&base=std&ls=std%7C${QCHIZU_RRIM_LAYER}&blend=0&disp=11&lcd=${QCHIZU_RRIM_LAYER}&vs=c1g1j0h0k0l0u0t0z0r0s0m0f1&d=m`;
const rrimLinkHtml = (lat: number, lng: number): string =>
  `<div style="margin-top:4px"><a href="${qchizuRrimUrl(lat, lng)}" target="_blank" rel="noopener noreferrer" style="font-size:10px;color:#b45309;font-weight:bold;text-decoration:underline">⛰ 赤色立体で見る(1m)</a></div>`;

// 地理院タイル（https://maps.gsi.go.jp/development/ichiran.html）を Google マップに重ねるレイヤー。
// 配信されている最大ズーム（nativeMax）より拡大したときは、親タイルを拡大して表示する。
const makeGsiTileLayer = (google: any, path: string, minZoom: number, nativeMax: number, opacity: number): any => {
  const tiles = new Set<HTMLElement>();
  return {
    tileSize: new google.maps.Size(256, 256),
    getTile: (coord: { x: number; y: number }, zoom: number, doc: Document) => {
      const div = doc.createElement("div");
      div.style.cssText = `width:256px;height:256px;overflow:hidden;position:relative;opacity:${opacity};`;
      tiles.add(div);
      const n = Math.pow(2, zoom);
      if (zoom < minZoom || zoom > 20 || coord.y < 0 || coord.y >= n) return div;
      const x = ((coord.x % n) + n) % n;
      const dz = Math.max(0, zoom - nativeMax);
      const sc = Math.pow(2, dz);
      const img = doc.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.src = `https://cyberjapandata.gsi.go.jp/xyz/${path}/${zoom - dz}/${Math.floor(x / sc)}/${Math.floor(coord.y / sc)}.png`;
      img.style.cssText = "position:absolute;left:0;top:0;width:256px;height:256px;max-width:none;transform-origin:0 0;";
      if (dz > 0) img.style.transform = `translate(${-(x % sc) * 256}px, ${-(coord.y % sc) * 256}px) scale(${sc})`;
      img.onerror = () => { img.style.display = "none"; }; // 範囲外（海・国外）のタイルは何も出さない
      div.appendChild(img);
      return div;
    },
    releaseTile: (el: HTMLElement) => { tiles.delete(el); },
    setOpacity: (o: number) => { tiles.forEach((t) => { t.style.opacity = String(o); }); },
  };
};

const jaSort = (a: string, b: string) =>
  (a || "").localeCompare(b || "", "ja", { sensitivity: "base" });

// ─── 座標取得ユーティリティ ────────────────────────────


// 市区町村→旧国名（複数国にまたがる県のみ詳細対応）
const CITY_TO_PROVINCE: Record<string, string> = {
  // 兵庫県
  "神戸市":"摂津","尼崎市":"摂津","西宮市":"摂津","芦屋市":"摂津","伊丹市":"摂津","宝塚市":"摂津","川西市":"摂津","猪名川町":"摂津",
  "姫路市":"播磨","明石市":"播磨","加古川市":"播磨","高砂市":"播磨","加西市":"播磨","加東市":"播磨","西脇市":"播磨","小野市":"播磨",
  "三木市":"播磨","相生市":"播磨","赤穂市":"播磨","たつの市":"播磨","宍粟市":"播磨","佐用町":"播磨","太子町":"播磨","稲美町":"播磨","播磨町":"播磨",
  "豊岡市":"但馬","養父市":"但馬","朝来市":"但馬","香美町":"但馬","新温泉町":"但馬",
  "丹波篠山市":"丹波","丹波市":"丹波",
  "淡路市":"淡路","洲本市":"淡路","南あわじ市":"淡路",
  // 京都府
  "京都市":"山城","宇治市":"山城","城陽市":"山城","向日市":"山城","長岡京市":"山城","八幡市":"山城","京田辺市":"山城","木津川市":"山城",
  "亀岡市":"丹波","南丹市":"丹波","京丹波町":"丹波",
  "福知山市":"丹後","舞鶴市":"丹後","綾部市":"丹後","宮津市":"丹後","京丹後市":"丹後","伊根町":"丹後","与謝野町":"丹後",
  // 岐阜県
  "岐阜市":"美濃","大垣市":"美濃","関市":"美濃","美濃市":"美濃","羽島市":"美濃","各務原市":"美濃","山県市":"美濃","瑞穂市":"美濃",
  "本巣市":"美濃","海津市":"美濃","養老町":"美濃","垂井町":"美濃","関ケ原町":"美濃","神戸町":"美濃","輪之内町":"美濃","安八町":"美濃",
  "笠松町":"美濃","岐南町":"美濃","多治見市":"美濃","中津川市":"美濃","瑞浪市":"美濃","恵那市":"美濃","土岐市":"美濃","可児市":"美濃",
  "御嵩町":"美濃","美濃加茂市":"美濃","坂祝町":"美濃","富加町":"美濃","川辺町":"美濃","七宗町":"美濃","八百津町":"美濃","白川町":"美濃","東白川村":"美濃",
  "高山市":"飛騨","飛騨市":"飛騨","下呂市":"飛騨","白川村":"飛騨",
  // 静岡県
  "浜松市":"遠江","磐田市":"遠江","袋井市":"遠江","掛川市":"遠江","菊川市":"遠江","御前崎市":"遠江","湖西市":"遠江",
  "森町":"遠江","浜松市天竜区":"遠江",
  "静岡市":"駿河","藤枝市":"駿河","焼津市":"駿河","島田市":"駿河","牧之原市":"駿河","吉田町":"駿河",
  "沼津市":"伊豆","熱海市":"伊豆","三島市":"伊豆","富士宮市":"駿河","伊東市":"伊豆","富士市":"駿河",
  "下田市":"伊豆","伊豆市":"伊豆","伊豆の国市":"伊豆","東伊豆町":"伊豆","河津町":"伊豆","南伊豆町":"伊豆","松崎町":"伊豆","西伊豆町":"伊豆",
  "函南町":"伊豆","清水町":"駿河","長泉町":"駿河","小山町":"駿河",
  // 愛知県
  "名古屋市":"尾張","一宮市":"尾張","春日井市":"尾張","犬山市":"尾張","江南市":"尾張","小牧市":"尾張","稲沢市":"尾張","尾張旭市":"尾張",
  "岩倉市":"尾張","豊明市":"尾張","日進市":"尾張","清須市":"尾張","北名古屋市":"尾張","弥富市":"尾張","あま市":"尾張","長久手市":"尾張",
  "東郷町":"尾張","豊山町":"尾張","大口町":"尾張","扶桑町":"尾張","大治町":"尾張","蟹江町":"尾張","飛島村":"尾張",
  "豊橋市":"三河","岡崎市":"三河","豊川市":"三河","蒲郡市":"三河","新城市":"三河","田原市":"三河","豊田市":"三河","刈谷市":"三河",
  "安城市":"三河","西尾市":"三河","知立市":"三河","高浜市":"三河","みよし市":"三河","碧南市":"三河",
  "幸田町":"三河","設楽町":"三河","東栄町":"三河","豊根村":"三河",
  "半田市":"尾張","常滑市":"尾張","東海市":"尾張","大府市":"尾張","知多市":"尾張","阿久比町":"尾張","東浦町":"尾張","南知多町":"尾張","美浜町":"尾張","武豊町":"尾張",
  // 三重県
  "津市":"伊勢","松阪市":"伊勢","伊勢市":"伊勢","多気町":"伊勢","明和町":"伊勢","大台町":"伊勢",
  "四日市市":"伊勢","桑名市":"伊勢","鈴鹿市":"伊勢","亀山市":"伊勢","いなべ市":"伊勢","木曽岬町":"伊勢","東員町":"伊勢","菰野町":"伊勢","朝日町":"伊勢","川越町":"伊勢",
  "鳥羽市":"志摩","志摩市":"志摩","南伊勢町":"志摩",
  "伊賀市":"伊賀","名張市":"伊賀",
  "尾鷲市":"紀伊","熊野市":"紀伊","紀北町":"紀伊","御浜町":"紀伊","紀宝町":"紀伊",
  // 新潟県
  "新潟市":"越後","長岡市":"越後","三条市":"越後","柏崎市":"越後","新発田市":"越後","小千谷市":"越後","加茂市":"越後","十日町市":"越後",
  "見附市":"越後","燕市":"越後","糸魚川市":"越後","妙高市":"越後","五泉市":"越後","上越市":"越後","阿賀野市":"越後","佐渡市":"佐渡",
  "魚沼市":"越後","南魚沼市":"越後","胎内市":"越後",
  // 福岡県
  "福岡市":"筑前","北九州市":"豊前","久留米市":"筑後","直方市":"筑前","飯塚市":"筑前","田川市":"筑前","柳川市":"筑後","八女市":"筑後",
  "筑後市":"筑後","大川市":"筑後","行橋市":"豊前","豊前市":"豊前","中間市":"筑前","小郡市":"筑前","筑紫野市":"筑前","春日市":"筑前",
  "大野城市":"筑前","宗像市":"筑前","太宰府市":"筑前","古賀市":"筑前","福津市":"筑前","うきは市":"筑後","宮若市":"筑前","嘉麻市":"筑前",
  "朝倉市":"筑前","みやま市":"筑後","糸島市":"筑前","那珂川市":"筑前",
  // 長崎県
  "長崎市":"肥前","佐世保市":"肥前","島原市":"肥前","諫早市":"肥前","大村市":"肥前","平戸市":"肥前","松浦市":"肥前","対馬市":"対馬",
  "壱岐市":"壱岐","五島市":"肥前","西海市":"肥前","雲仙市":"肥前","南島原市":"肥前",
  // 大分県
  "大分市":"豊後","別府市":"豊後","中津市":"豊前","日田市":"豊後","佐伯市":"豊後","臼杵市":"豊後","津久見市":"豊後","竹田市":"豊後",
  "豊後高田市":"豊前","杵築市":"豊後","宇佐市":"豊前","豊後大野市":"豊後","由布市":"豊後","国東市":"豊前",
  // 福島県
  "福島市":"陸奥","郡山市":"岩代","いわき市":"磐城","白河市":"岩代","須賀川市":"岩代","喜多方市":"陸奥","相馬市":"陸奥","二本松市":"岩代",
  "田村市":"岩代","南相馬市":"陸奥","伊達市":"陸奥","本宮市":"岩代","桑折町":"陸奥","国見町":"陸奥","川俣町":"陸奥","大玉村":"岩代",
  "鏡石町":"岩代","天栄村":"岩代","西郷村":"陸奥","泉崎村":"陸奥","中島村":"陸奥","矢吹町":"岩代","棚倉町":"岩代","矢祭町":"岩代",
  "塙町":"岩代","鮫川村":"岩代","石川町":"岩代","玉川村":"岩代","平田村":"岩代","浅川町":"岩代","古殿町":"岩代","三春町":"岩代","小野町":"岩代",
  "富岡町":"磐城","川内村":"磐城","大熊町":"磐城","双葉町":"磐城","浪江町":"磐城","葛尾村":"磐城","新地町":"陸奥","飯舘村":"陸奥",
  "広野町":"磐城","楢葉町":"磐城","川俣町":"陸奥","只見町":"岩代","南会津町":"岩代","下郷町":"岩代","檜枝岐村":"岩代","北塩原村":"陸奥",
  "西会津町":"陸奥","磐梯町":"陸奥","猪苗代町":"陸奥","会津坂下町":"陸奥","湯川村":"陸奥","柳津町":"陸奥","三島町":"陸奥","金山町":"陸奥","昭和村":"陸奥","会津美里町":"陸奥",
  // 島根県
  "松江市":"出雲","浜田市":"石見","出雲市":"出雲","益田市":"石見","大田市":"石見","安来市":"出雲","江津市":"石見","雲南市":"出雲","隠岐の島町":"隠岐","海士町":"隠岐","西ノ島町":"隠岐","知夫村":"隠岐",
  // 岡山県
  "岡山市":"備前","倉敷市":"備中","津山市":"美作","玉野市":"備前","笠岡市":"備中","井原市":"備中","総社市":"備中","高梁市":"備中","新見市":"備中","備前市":"備前","瀬戸内市":"備前","赤磐市":"備前","真庭市":"美作","美作市":"美作","浅口市":"備中",
  // 広島県
  "広島市":"安芸","福山市":"備後","三原市":"備後","尾道市":"備後","呉市":"安芸","東広島市":"安芸","廿日市市":"安芸","安芸高田市":"安芸","江田島市":"安芸","府中市":"備後","三次市":"備後","庄原市":"備後","大竹市":"安芸",
};

// 都道府県→旧国名（1国のみの県）
const PREF_TO_PROVINCE_SINGLE: Record<string, string> = {
  "北海道":"蝦夷","栃木県":"下野","群馬県":"上野","埼玉県":"武蔵","東京都":"武蔵",
  "富山県":"越中","山梨県":"甲斐","長野県":"信濃","滋賀県":"近江","奈良県":"大和",
  "和歌山県":"紀伊","徳島県":"阿波","香川県":"讃岐","愛媛県":"伊予","高知県":"土佐","熊本県":"肥後","宮崎県":"日向","沖縄県":"琉球",
};

// 都道府県+市区町村から旧国名を取得
const getProvinceFromPref = (pref: string, city?: string): string => {
  // 1. 市区町村レベルで検索
  if (city) {
    const cityProvince = CITY_TO_PROVINCE[city];
    if (cityProvince) return cityProvince;
  }
  // 2. 1県1国の場合
  const single = PREF_TO_PROVINCE_SINGLE[pref];
  if (single) return single;
  // 3. 複数国の県はフォールバックなし（市区町村不明なら空欄のまま）
  return "";
};

// フォーム用ジオコード（SDK版・HTTPリファラー制限を回避）
// MapPageが常時マウントされているためSDKは起動時に初期化済み
const geocodeAddressForForm = (address: string): Promise<{ pref: string; city: string } | null> => {
  return new Promise((resolve) => {
    const waitForSDK = (retries: number) => {
      const google = (window as any).google;
      if (google?.maps?.Geocoder) {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode({ address, region: "jp" }, (results: any, status: any) => {
          if (status !== "OK" || !results?.[0]) { resolve(null); return; }
          const comps = results[0].address_components || [];
          const prefComp = comps.find((c: any) => c.types.includes("administrative_area_level_1"));
          const cityComp = comps.find((c: any) =>
            c.types.includes("locality") || c.types.includes("administrative_area_level_2")
          );
          resolve({ pref: prefComp?.long_name || "", city: cityComp?.long_name || "" });
        });
      } else if (retries > 0) {
        // SDKがまだ初期化されていない場合は500ms待ってリトライ（最大5秒）
        setTimeout(() => waitForSDK(retries - 1), 500);
      } else {
        resolve(null);
      }
    };
    waitForSDK(10); // 最大10回リトライ（5秒）
  });
};

// 日本国内の座標かチェック（おおよその範囲）
const isInJapan = (lat: number, lng: number): boolean =>
  lat >= 24 && lat <= 46 && lng >= 122 && lng <= 154;

// 座標取得のメイン関数（ブラウザSDK版・HTTPリファラー制限を回避）
const resolveCoords = (name: string, address: string, pref: string): Promise<{ lat: number; lng: number } | null> => {
  return new Promise((resolve) => {
    const google = (window as any).google;
    if (!google?.maps?.Geocoder) { resolve(null); return; }

    const geocoder = new google.maps.Geocoder();

    // タイムアウト付きのジオコード（5秒で諦めてnullを返す）
    const geocodeOne = (query: string): Promise<{ lat: number; lng: number } | null> =>
      new Promise(res => {
        const timer = setTimeout(() => res(null), 5000); // 5秒タイムアウト
        geocoder.geocode({ address: query, region: "jp" }, (results: any, status: any) => {
          clearTimeout(timer);
          if (status === "OK" && results?.[0]) {
            const loc = results[0].geometry.location;
            const lat = loc.lat(), lng = loc.lng();
            if (isInJapan(lat, lng)) res({ lat, lng });
            else res(null);
          } else res(null);
        });
      });

    // 住所 → 都道府県+城名 → 城名のみ の順で試行
    (async () => {
      if (address) {
        const query = (pref && !address.startsWith(pref)) ? `${pref}${address}` : address;
        const r = await geocodeOne(query);
        if (r) { resolve(r); return; }
      }
      if (pref) {
        const r = await geocodeOne(`${pref} ${name}`);
        if (r) { resolve(r); return; }
      }
      const r = await geocodeOne(name);
      resolve(r ?? null);
    })();
  });
};
const MAX_BYTES = 50 * 1024;

const compressImage = (file: File, maxSide: number, quality: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target!.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const processPhoto = async (file: File): Promise<{ data: string; error?: string }> => {
  let data = await compressImage(file, 400, 0.70);
  if (Math.round((data.length * 3) / 4) <= MAX_BYTES) return { data };
  data = await compressImage(file, 300, 0.60);
  const bytes = Math.round((data.length * 3) / 4);
  if (bytes <= MAX_BYTES) return { data };
  return { data: "", error: `圧縮後も ${Math.round(bytes / 1024)}KB になりました。より小さい画像を選んでください。` };
};

// ─── 共通コンポーネント ─────────────────────────────────

const CastleIcon = () => (
  <div className="relative w-12 h-12 flex items-center justify-center">
    <svg viewBox="0 0 100 100" className="w-10 h-10" fill="none">
      <rect x="0" y="0" width="100" height="100" rx="18" fill="#D2B48C" />
      <circle cx="20" cy="25" r="8" fill="white" fillOpacity="0.3" />
      <path d="M10 90 L90 90 L80 60 L20 60 Z" fill="#57534e" />
      <path d="M20 60 L80 60 L75 55 L25 55 Z" fill="#44403c" />
      <rect x="30" y="38" width="40" height="18" fill="#ffffff" />
      <path d="M25 38 L75 38 L70 32 L30 32 Z" fill="#292524" />
      <rect x="37" y="22" width="26" height="12" fill="#ffffff" />
      <path d="M35 22 L65 22 L60 14 L40 14 Z" fill="#292524" />
      <rect x="38" y="44" width="6" height="6" fill="#1c1917" />
      <rect x="56" y="44" width="6" height="6" fill="#1c1917" />
      <rect x="47" y="26" width="6" height="6" fill="#1c1917" />
    </svg>
  </div>
);

const Stars = ({ rating, size = 12 }: { rating: number; size?: number }) => (
  <div className="flex gap-0.5 items-center shrink-0">
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={size}
        className={n <= (rating || 5) ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-200"} />
    ))}
  </div>
);

// ─── 都道府県一覧ページ ─────────────────────────────────

const PrefecturePage = ({ castles, onCastleSelect }: { castles: any[]; onCastleSelect: (castle: any) => void }) => {
  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    castles.forEach((c) => {
      const pref = c.pref || "未設定";
      if (!map[pref]) map[pref] = [];
      map[pref].push(c);
    });
    const result: { pref: string; items: any[] }[] = [];
    PREF_ORDER.forEach((p) => { if (map[p]) result.push({ pref: p, items: map[p] }); });
    if (map["未設定"]) result.push({ pref: "未設定", items: map["未設定"] });
    return result;
  }, [castles]);

  const visitedPrefs = new Set(castles.map((c) => c.pref).filter(Boolean));
  const unvisitedPrefs = PREF_ORDER.filter((p) => !visitedPrefs.has(p));

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6" style={{ paddingBottom: "160px" }}>
      <div className="mb-6 p-5 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl border border-amber-100 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-0.5">訪問都道府県</p>
          <p className="text-3xl font-black text-stone-900">
            {grouped.length}<span className="text-sm font-normal text-stone-400 ml-1">/ 47</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-0.5">合計</p>
          <p className="text-3xl font-black text-stone-900">
            {castles.length}<span className="text-sm font-normal text-stone-400 ml-1">件</span>
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {grouped.map(({ pref, items }) => (
          <div key={pref} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="px-5 py-3 bg-stone-50 border-b border-stone-100 flex items-center justify-between">
              <h3 className="font-black text-sm text-stone-400">{pref}</h3>
              <span className="text-[10px] font-black text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                {items.length} 件
              </span>
            </div>
            <div className="divide-y divide-stone-50">
              {[...items].sort((a, b) => (b.rating || 5) - (a.rating || 5)).map((castle) => (
                <div key={castle.id} className="pl-10 pr-5 py-2 flex items-center justify-between gap-3 hover:bg-amber-50 transition-colors cursor-pointer"
                  onClick={() => onCastleSelect(castle)}>
                  <div className="flex items-center gap-2 min-w-0">
                    {castle.recordType === "battlefield" && <Sword size={11} className="text-stone-400 shrink-0" />}
                    <span className="text-sm font-bold text-stone-800 truncate">{castle.name}</span>
                  </div>
                  <Stars rating={castle.rating || 5} size={11} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {unvisitedPrefs.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-black text-stone-300 uppercase tracking-widest">未訪問</span>
            <span className="text-[10px] font-black text-stone-300">{unvisitedPrefs.length} 県</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unvisitedPrefs.map((pref) => (
              <span key={pref} className="text-[11px] font-bold text-stone-300 bg-stone-50 border border-stone-100 px-3 py-1 rounded-full">
                {pref}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── マップページ ───────────────────────────────────────

// ─── マップページ（Google Maps） ───────────────────────

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

// Google Geocoding API で住所から座標取得（高精度）
// fetchCoordsFromGoogleGeocoding は resolveCoords(SDK版)に統合済み


// ─── 統計ページ ────────────────────────────────────────
const StatsPage = ({ castles, onNavigate }: {
  castles: any[];
  onNavigate: (sortKey: string) => void;
}) => {
  const visited = castles.filter(c => c.recordType !== "battlefield");
  const battlefields = castles.filter(c => c.recordType === "battlefield");
  // 城名でリスト照合のみ（手動設定は無視・常に一貫した基準）
  const hyakuCount  = visited.filter(c => HYAKU_MEIJO.has(c.name)).length;
  const zokuCount   = visited.filter(c => ZOKU_MEIJO.has(c.name)).length;
  const genzonCount = visited.filter(c => GENZON_TENSHU.has(c.name)).length;

  // 城名不一致チェック：meijoCategoryが設定されているがリストと一致しない城
  const mismatchHyaku = visited.filter(c =>
    c.meijoCategory === "100名城" && !HYAKU_MEIJO.has(c.name));
  const mismatchZoku = visited.filter(c =>
    c.meijoCategory === "続100名城" && !ZOKU_MEIJO.has(c.name));

  // 100城ごとの到達日
  const milestones = useMemo(() => {
    // 訪問日が入力されている城のみ、日付順にソート
    const withDate = visited
      .filter(c => c.visitDate && c.visitDate.length >= 4)
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate));

    const results: { count: number; date: string; name: string }[] = [];
    const milestoneNums = [100, 200, 300, 400, 500];
    milestoneNums.forEach(n => {
      if (withDate.length >= n) {
        const c = withDate[n - 1];
        results.push({ count: n, date: c.visitDate, name: c.name });
      }
    });
    // 現在の訪問数（訪問日あり）も参考表示
    return { milestones: results, totalWithDate: withDate.length };
  }, [visited]);

  // 訪問年別集計
  const yearData = useMemo(() => {
    const map: Record<string, { castle: number; battlefield: number }> = {};
    castles.forEach(c => {
      const raw = c.visitDate || "";
      const year = raw.slice(0, 4);
      if (!year || isNaN(Number(year)) || Number(year) < 1990) return;
      if (!map[year]) map[year] = { castle: 0, battlefield: 0 };
      if (c.recordType === "battlefield") map[year].battlefield++;
      else map[year].castle++;
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
      .map(([year, v]) => ({ year, ...v, total: v.castle + v.battlefield }));
  }, [castles]);

  const maxYear = Math.max(...yearData.map(d => d.total), 1);

  // 評価分布
  const ratingData = useMemo(() => {
    const map: Record<number, number> = {1:0,2:0,3:0,4:0,5:0};
    visited.forEach(c => { const r = c.rating || 3; if (map[r] !== undefined) map[r]++; });
    return Object.entries(map).map(([r, count]) => ({ rating: Number(r), count }));
  }, [visited]);
  const maxRating = Math.max(...ratingData.map(d => d.count), 1);

  // 都道府県TOP5
  const prefTop = useMemo(() => {
    const map: Record<string, number> = {};
    visited.forEach(c => { if (c.pref) map[c.pref] = (map[c.pref] || 0) + 1; });
    return Object.entries(map).sort(([,a],[,b]) => b - a).slice(0, 5);
  }, [visited]);
  const maxPref = Math.max(...prefTop.map(([,v]) => v), 1);

  const ratingColors: Record<number,string> = {1:"#9ca3af",2:"#6b7280",3:"#7c6a56",4:"#d97706",5:"#B7410E"};

  return (
    <div className="space-y-6 pb-24">
      {/* サマリーカード */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "訪問城郭", value: visited.length, unit: "城", color: "#B7410E", emoji: "🏯" },
          { label: "古戦場", value: battlefields.length, unit: "箇所", color: "#7c6a56", emoji: "⚔️" },
          { label: "訪問都道府県", value: new Set(visited.map(c=>c.pref).filter(Boolean)).size, unit: "県", color: "#d97706", emoji: "🗾" },
          { label: "5つ星の城", value: visited.filter(c=>c.rating===5).length, unit: "城", color: "#f59e0b", emoji: "⭐" },
        ].map(({ label, value, unit, color, emoji }) => (
          <div key={label} className="bg-white rounded-[20px] p-4 shadow-sm border border-stone-100">
            <div className="text-2xl mb-1">{emoji}</div>
            <div className="text-2xl font-black" style={{ color }}>{value}<span className="text-sm font-normal text-stone-400 ml-1">{unit}</span></div>
            <div className="text-[11px] text-stone-400 font-black">{label}</div>
          </div>
        ))}
      </div>

      {/* 名城カード */}
      {/* 100城到達マイルストーン */}
      {milestones.milestones.length > 0 && (
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-stone-100">
          <h3 className="font-black text-stone-800 mb-1 text-sm">🏯 訪問マイルストーン</h3>
          <p className="text-[11px] text-stone-400 mb-4">城のみ・訪問日入力済み {milestones.totalWithDate}城が対象</p>
          <div className="space-y-2.5">
            {milestones.milestones.map(({ count, date, name }) => (
              <div key={count} className="flex items-center gap-3 bg-stone-50 rounded-[14px] px-4 py-3 border border-stone-100">
                <div className="shrink-0 w-14 h-14 rounded-full bg-amber-100 border-2 border-amber-400 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-black text-amber-600 leading-none">第</span>
                  <span className="text-lg font-black text-amber-700 leading-none">{count}</span>
                  <span className="text-[10px] font-black text-amber-600 leading-none">城</span>
                </div>
                <div className="min-w-0">
                  <p className="text-base font-black text-stone-700">{date.replace(/-/g, "/")}</p>
                  <p className="text-sm font-bold text-stone-500 truncate">{name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(hyakuCount > 0 || zokuCount > 0 || genzonCount > 0) && (
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-stone-100">
          <h3 className="font-black text-stone-800 mb-4 text-sm">🏆 名城スタンプ</h3>
          <div className="grid grid-cols-3 gap-2">
            {([
              { key:"hyaku",  bg:"bg-amber-50", border:"border-amber-200", icon:"🏅", count:hyakuCount,  total:100, numColor:"text-amber-600", lblColor:"text-amber-700", barBg:"bg-amber-200", bar:"bg-amber-500", label:"100名城"  },
              { key:"zoku",   bg:"bg-stone-50", border:"border-stone-200", icon:"🎖", count:zokuCount,   total:100, numColor:"text-stone-600", lblColor:"text-stone-500", barBg:"bg-stone-200", bar:"bg-stone-500", label:"続100名城"},
              { key:"genzon", bg:"bg-sky-50",   border:"border-sky-200",   icon:"🏯", count:genzonCount, total:12,  numColor:"text-sky-700",   lblColor:"text-sky-700",   barBg:"bg-sky-200",   bar:"bg-sky-500",   label:"現存天守" },
            ] as const).map(({ key, bg, border, icon, count, total, numColor, lblColor, barBg, bar, label }) => (
              <button key={key} onClick={() => onNavigate(key)}
                className={`${bg} rounded-[16px] p-3 border ${border} text-left w-full hover:opacity-75 active:scale-95 transition-all`}>
                <div className="text-xl mb-1">{icon}</div>
                <div className={`text-xl font-black ${numColor}`}>
                  {count}<span className="text-xs font-normal text-stone-400 ml-0.5">/ {total}</span>
                </div>
                <div className={`text-[10px] ${lblColor} font-black mt-0.5`}>{label}</div>
                {count > 0 && (
                  <div className={`mt-1.5 h-1.5 ${barBg} rounded-full overflow-hidden`}>
                    <div className={`h-full ${bar} rounded-full transition-all`} style={{ width: `${(count/total)*100}%` }} />
                  </div>
                )}
                <div className="text-[9px] text-stone-400 mt-1.5">→ 一覧へ</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 城名不一致リスト */}
      {(mismatchHyaku.length > 0 || mismatchZoku.length > 0) && (
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-rose-100">
          <h3 className="font-black text-rose-700 mb-1 text-sm">⚠️ 名城区分：城名不一致</h3>
          <p className="text-[11px] text-stone-400 mb-4">カードに「100名城」「続100名城」と表示されているが、登録城名が正式リストと一致しないため分析の訪問数にカウントされていません。編集画面で城名を正式名称に修正するか、名城区分を「なし」に変更してください。</p>
          {mismatchHyaku.length > 0 && (
            <div className="mb-3">
              <div className="text-[11px] font-black text-amber-700 mb-2">🏅 100名城（{mismatchHyaku.length}件）</div>
              <div className="space-y-1.5">
                {mismatchHyaku.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-[12px] px-3 py-2">
                    <div>
                      <span className="text-sm font-black text-stone-800">{c.name}</span>
                      <span className="text-[10px] text-stone-400 ml-2">{c.pref}</span>
                    </div>
                    <span className="text-[10px] text-rose-500 font-black">リスト不一致</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {mismatchZoku.length > 0 && (
            <div>
              <div className="text-[11px] font-black text-stone-600 mb-2">🎖 続100名城（{mismatchZoku.length}件）</div>
              <div className="space-y-1.5">
                {mismatchZoku.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between bg-stone-50 border border-stone-200 rounded-[12px] px-3 py-2">
                    <div>
                      <span className="text-sm font-black text-stone-800">{c.name}</span>
                      <span className="text-[10px] text-stone-400 ml-2">{c.pref}</span>
                    </div>
                    <span className="text-[10px] text-rose-500 font-black">リスト不一致</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 訪問年グラフ */}
      {yearData.length > 0 && (
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-stone-100">
          <h3 className="font-black text-stone-800 mb-4 text-sm">📅 訪問年別</h3>
          <div className="space-y-2">
            {yearData.map(({ year, castle, battlefield, total }) => (
              <div key={year} className="flex items-center gap-3">
                <div className="text-[11px] font-black text-stone-500 w-10 shrink-0">{year}</div>
                <div className="flex-1 flex gap-0.5 h-6 rounded overflow-hidden bg-stone-50">
                  {castle > 0 && (
                    <div className="h-full flex items-center justify-end pr-1 transition-all"
                      style={{ width: `${(castle/maxYear)*100}%`, background: "#B7410E", minWidth: castle > 0 ? "20px" : "0" }}>
                      <span className="text-white text-[9px] font-black">{castle}</span>
                    </div>
                  )}
                  {battlefield > 0 && (
                    <div className="h-full flex items-center justify-end pr-1 transition-all"
                      style={{ width: `${(battlefield/maxYear)*100}%`, background: "#7c6a56", minWidth: battlefield > 0 ? "20px" : "0" }}>
                      <span className="text-white text-[9px] font-black">{battlefield}</span>
                    </div>
                  )}
                </div>
                <div className="text-[11px] font-black text-stone-600 w-6 shrink-0">{total}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-4 mt-3">
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{background:"#B7410E"}}></div><span className="text-[10px] text-stone-400">城郭</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm" style={{background:"#7c6a56"}}></div><span className="text-[10px] text-stone-400">古戦場</span></div>
          </div>
        </div>
      )}

      {/* 評価分布 */}
      <div className="bg-white rounded-[20px] p-5 shadow-sm border border-stone-100">
        <h3 className="font-black text-stone-800 mb-4 text-sm">⭐ 評価分布</h3>
        <div className="space-y-2">
          {ratingData.slice().reverse().map(({ rating, count }) => (
            <div key={rating} className="flex items-center gap-3">
              <div className="flex shrink-0">
                {[1,2,3,4,5].map(n => (
                  <span key={n} style={{ color: n <= rating ? ratingColors[rating] : "#e5e7eb", fontSize: "13px" }}>★</span>
                ))}
              </div>
              <div className="flex-1 bg-stone-50 rounded overflow-hidden h-5">
                <div className="h-full flex items-center justify-end pr-1 transition-all"
                  style={{ width: `${(count/maxRating)*100}%`, background: ratingColors[rating], minWidth: count > 0 ? "24px" : "0" }}>
                  {count > 0 && <span className="text-white text-[9px] font-black">{count}</span>}
                </div>
              </div>
              <div className="text-[11px] text-stone-400 w-8 shrink-0">{count}城</div>
            </div>
          ))}
        </div>
      </div>

      {/* 都道府県TOP5 */}
      {prefTop.length > 0 && (
        <div className="bg-white rounded-[20px] p-5 shadow-sm border border-stone-100">
          <h3 className="font-black text-stone-800 mb-4 text-sm">🗾 都道府県TOP5</h3>
          <div className="space-y-2">
            {prefTop.map(([pref, count], i) => (
              <div key={pref} className="flex items-center gap-3">
                <div className="text-[11px] font-black w-5 shrink-0" style={{ color: i===0?"#B7410E":i===1?"#d97706":i===2?"#7c6a56":"#9ca3af" }}>
                  {i+1}
                </div>
                <div className="text-[11px] font-black text-stone-700 w-20 shrink-0">{pref}</div>
                <div className="flex-1 bg-stone-50 rounded overflow-hidden h-5">
                  <div className="h-full flex items-center justify-end pr-1 transition-all"
                    style={{ width: `${(count/maxPref)*100}%`, background: i===0?"#B7410E":i===1?"#d97706":i===2?"#7c6a56":"#9ca3af", minWidth: "24px" }}>
                    <span className="text-white text-[9px] font-black">{count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const MapPage = ({ castles, wishes, onCastleSelect, focusCastleId, focusWishId, onFocusHandled, isVisible,
  osmCastles, meijoCoords, focusMeijo, onNearbyAddWish, onNearbyVisited, onWishVisited }: {
  castles: any[];
  wishes?: any[];
  onCastleSelect: (castle: any) => void;
  focusCastleId?: string | null;
  focusWishId?: string | null;
  onFocusHandled?: () => void;
  isVisible?: boolean;
  osmCastles?: OsmCastle[];
  meijoCoords?: Record<string, { lat: number; lng: number }>;
  focusMeijo?: MeijoEntry | null;
  onNearbyAddWish?: (item: NearbyItem) => void;
  onNearbyVisited?: (item: NearbyItem) => void;
  onWishVisited?: (wish: any) => void;
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapSearch, setMapSearch] = useState("");
  const mapSearchRef = useRef<HTMLInputElement>(null);
  const [editingCoord, setEditingCoord] = useState<any>(null);
  const coordMapRef = useRef<HTMLDivElement>(null);
  const coordMapInstanceRef = useRef<any>(null);
  const [coordLatLng, setCoordLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const pendingFocusRef = useRef<string | null>(null);
  const geocodedWishIdsRef = useRef<Set<string>>(new Set()); // ジオコード済みwish IDを記録（ループ防止）
  const wishesRef = useRef<any[]>([]); // 最新wishesを常に参照（クロージャ問題回避）
  useEffect(() => { wishesRef.current = wishes || []; }, [wishes]);
  const castlesRef = useRef<any[]>([]); // 最新castlesを常に参照（クロージャ問題回避）
  useEffect(() => { castlesRef.current = castles || []; }, [castles]);
  const [mapType, setMapType] = useState<"roadmap" | "satellite">("roadmap");
  // 現在地周辺の城
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<"idle" | "loading" | "error">("idle");
  const [locError, setLocError] = useState("");
  const [radiusKm, setRadiusKm] = useState(10);
  const [searchOrigin, setSearchOrigin] = useState<SearchOrigin | null>(null); // 検索の基準点（現在地 or 地図の中心）
  const [viewCenter, setViewCenter] = useState<{ lat: number; lng: number } | null>(null); // いま表示している地図の中心
  const nearbyMarkersRef = useRef<any[]>([]);
  const userMarkerRef = useRef<any>(null);
  const tempMarkerRef = useRef<any>(null); // 100名城カードの「地図で見る」用の仮ピン
  // 赤色立体地図（地理院タイル）
  const [rrimOn, setRrimOn] = useState(false);
  const [rrimPanel, setRrimPanel] = useState(false);
  const [rrimOpacity, setRrimOpacity] = useState(0.7);
  const rrimLayerRef = useRef<any>(null);

  // Google Maps 初期化
  useEffect(() => {
    const initMap = () => {
      const google = (window as any).google;
      if (!mapRef.current || mapInstanceRef.current || !google?.maps) return;
      const map = new google.maps.Map(mapRef.current, {
        center: { lat: 35.180, lng: 136.907 },
        zoom: 10,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: true,
        zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
      });

      // スタイル調整（ポップアップ余白削減・ボタン文字縮小）
      const style = document.createElement("style");
      style.id = "gmap-custom-style";
      if (!document.getElementById("gmap-custom-style")) {
        style.textContent = `
          .gm-style .gm-style-iw-c { padding: 0 !important; min-width: 0 !important; box-shadow: 0 2px 12px rgba(0,0,0,0.2) !important; }
          .gm-style .gm-style-iw-d { overflow: hidden !important; padding: 8px 28px 8px 10px !important; }
          .gm-style-iw-ch { display: none !important; }
          .gm-ui-hover-effect { position: absolute !important; top: 4px !important; right: 2px !important; width: 20px !important; height: 20px !important; opacity: 0.6 !important; }
          .gm-ui-hover-effect span { width: 12px !important; height: 12px !important; margin: 4px !important; }
        `;
        document.head.appendChild(style);
      }

      mapInstanceRef.current = map;
      infoWindowRef.current = new google.maps.InfoWindow({ disableAutoPan: false });
      setMapReady(true);
    };

    const scriptId = "google-maps-script";
    if ((window as any).google?.maps) { initMap(); }
    else if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&language=ja`;
      script.async = true;
      script.onload = initMap;
      document.head.appendChild(script);
    } else {
      document.getElementById(scriptId)!.addEventListener("load", initMap);
    }

    return () => {
      markersRef.current.forEach(m => m.setMap(null));
      markersRef.current = [];
      // mapInstanceRef・infoWindowRef はここでnullにしない
      // （nullにするとコンポーネント再レンダリング時に再初期化ループが発生する）
    };
  }, []);

  // mapType切り替え
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setMapTypeId(mapType);
  }, [mapType]);

  // フォーカス処理（訪問済み城 or 行きたい城）
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    // 訪問済み城のフォーカス
    const castleTargetId = focusCastleId || pendingFocusRef.current;
    if (castleTargetId) {
      pendingFocusRef.current = null;
      const castle = castles.find((c: any) => c.id === castleTargetId);
      if (castle) {
        if (castle.lat && castle.lng) {
          map.setCenter({ lat: castle.lat, lng: castle.lng });
          map.setZoom(14);
          setTimeout(() => {
            const marker = markersRef.current.find(m => (m as any)._castleId === castleTargetId);
            if (marker) openInfoWindow(castle, marker);
          }, 200);
        } else {
          const prefCoords = PREF_COORDS[castle.pref];
          if (prefCoords) { map.setCenter({ lat: prefCoords[0], lng: prefCoords[1] }); map.setZoom(11); }
        }
      }
      onFocusHandled?.();
      return;
    }

    // 行きたい城のフォーカス
    if (focusWishId && wishes) {
      const wish = wishes.find((w: any) => w.id === focusWishId);
      if (wish) {
        if (wish.lat && wish.lng) {
          map.setCenter({ lat: wish.lat, lng: wish.lng });
          map.setZoom(14);
          setTimeout(() => {
            const marker = markersRef.current.find(m => (m as any)._wishId === focusWishId);
            if (marker) {
              const latestWish = wishesRef.current.find((w: any) => w.id === focusWishId) || wish;
              openWishInfoWindow(latestWish, marker);
            }
          }, 200);
        } else {
          const prefCoords = PREF_COORDS[wish.pref];
          if (prefCoords) { map.setCenter({ lat: prefCoords[0], lng: prefCoords[1] }); map.setZoom(11); }
        }
      }
      onFocusHandled?.();
    }
  }, [focusCastleId, focusWishId, mapReady]);

  // isVisible変化時：フォーカスなしでマップタブに来た時だけ名古屋にリセット
  useEffect(() => {
    if (!isVisible && tempMarkerRef.current) { tempMarkerRef.current.setMap(null); tempMarkerRef.current = null; }
    if (!isVisible || !mapReady || !mapInstanceRef.current) return;
    if (!focusCastleId && !focusWishId && !focusMeijo && !pendingFocusRef.current) {
      infoWindowRef.current?.close();
      mapInstanceRef.current.setCenter({ lat: 35.180, lng: 136.907 });
      mapInstanceRef.current.setZoom(10);
    }
  }, [isVisible]);

  // 100名城カードの「地図で見る」：座標が分かればそこへ。無い城は押したときだけGoogle検索で位置を出す（保存しない）
  useEffect(() => {
    if (!mapReady || !focusMeijo || !mapInstanceRef.current) return;
    const google = (window as any).google;
    const map = mapInstanceRef.current;
    const entry = focusMeijo;
    const category = HYAKU_MEIJO.has(entry.name) ? "100名城" : "続100名城";
    const show = (lat: number, lng: number, approx: boolean) => {
      if (tempMarkerRef.current) tempMarkerRef.current.setMap(null);
      const marker = new google.maps.Marker({
        position: { lat, lng }, map, title: entry.name, zIndex: 999,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 10, fillColor: "#d97706", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
      });
      tempMarkerRef.current = marker;
      map.setCenter({ lat, lng });
      map.setZoom(14);
      const iw = infoWindowRef.current;
      if (iw) {
        iw.setContent(`<div style="font-family:sans-serif;padding:2px 4px 4px 0;min-width:120px;max-width:200px">
          <div style="font-weight:900;font-size:11px;color:#d97706">🏅 ${category} No.${entry.no}</div>
          <div style="font-weight:900;font-size:13px;color:#374151">${escapeHtml(entry.name)}</div>
          <div style="font-size:11px;color:#6b7280">${escapeHtml(entry.pref)}</div>
          ${approx ? `<div style="font-size:10px;color:#9ca3af;margin-top:2px">位置はGoogle検索による目安です</div>` : ""}
          ${rrimLinkHtml(lat, lng)}
        </div>`);
        iw.open(map, marker);
      }
    };
    const known = meijoCoords?.[entry.name];
    if (known) {
      show(known.lat, known.lng, false);
    } else {
      resolveCoords(entry.name, "", entry.pref).then((r) => {
        if (r) show(r.lat, r.lng, true);
        else {
          const pc = PREF_COORDS[entry.pref];
          if (pc) { map.setCenter({ lat: pc[0], lng: pc[1] }); map.setZoom(10); }
        }
      });
    }
    onFocusHandled?.();
  }, [focusMeijo, mapReady]);

  // ③ ポップアップ：×ボタンと城名同行、位置修正を★と同行
  const openInfoWindow = (castle: any, marker: any) => {
    const google = (window as any).google;
    if (!infoWindowRef.current || !mapInstanceRef.current) return;
    const cp = marker.getPosition?.();
    const rrimLink = cp ? rrimLinkHtml(cp.lat(), cp.lng()) : "";
    const starsHtml = [1,2,3,4,5].map(n =>
      `<span style="color:${n<=(castle.rating||5)?"#F59E0B":"#e5e7eb"};font-size:12px">★</span>`
    ).join("");
    infoWindowRef.current.setContent(`
      <div style="font-family:sans-serif;padding:2px 4px 4px 0;min-width:120px;max-width:180px">
        <div id="iw-name-${castle.id}" style="font-weight:900;font-size:13px;margin-bottom:2px;color:#B7410E;cursor:pointer;text-decoration:underline;line-height:1.3;padding-right:4px">${castle.name}</div>
        <div style="font-size:10px;color:#78716c;margin-bottom:2px;display:flex;flex-wrap:wrap;gap:4px;">
          ${castle.recordType==="battlefield"?`<span style="color:#7c6a56;font-weight:700">古戦場</span>`:""}
          ${castle.province?`<span style="color:#92400e;font-weight:700">${castle.province}国</span>`:""}
          ${castle.pref?`<span>${castle.pref}</span>`:""}
        </div>
        ${castle.visitDate?`<div style="font-size:10px;color:#666;margin-bottom:2px">📅 ${castle.visitDate}</div>`:""}
        <div style="display:flex;align-items:center;gap:8px;">
          <div>${starsHtml}</div>
          <span id="iw-edit-${castle.id}" style="font-size:10px;color:#B7410E;cursor:pointer;text-decoration:underline;font-weight:bold;white-space:nowrap">位置修正</span>
        </div>
        ${rrimLink}
      </div>`);
    infoWindowRef.current.open(mapInstanceRef.current, marker);
    google.maps.event.addListenerOnce(infoWindowRef.current, "domready", () => {
      const nameEl = document.getElementById(`iw-name-${castle.id}`);
      if (nameEl) nameEl.addEventListener("click", () => onCastleSelect(castle));
      const editEl = document.getElementById(`iw-edit-${castle.id}`);
      if (editEl) editEl.addEventListener("click", () => {
        infoWindowRef.current?.close();
        setEditingCoord(castle);
        setCoordLatLng(castle.lat && castle.lng ? { lat: castle.lat, lng: castle.lng } : null);
      });
    });
  };

  // wish用ポップアップ表示（MapPageのメソッドとして定義・スコープ問題を解消）
  const openWishInfoWindow = (wishData: any, wMarker: any) => {
    const google = (window as any).google;
    const iw = infoWindowRef.current; if (!iw || !mapInstanceRef.current) return;
    const wishId = wishData.id;
    const wp = wMarker.getPosition?.();
    const rrimLink = wp ? rrimLinkHtml(wp.lat(), wp.lng()) : "";
    iw.setContent(`<div style="font-family:sans-serif;padding:2px 4px 4px 0;min-width:120px;max-width:180px">
      <div style="font-weight:900;font-size:13px;color:#16a34a">⭐ 行きたい</div>
      <div style="font-weight:900;font-size:13px;color:#374151">${wishData.name}</div>
      ${wishData.pref ? `<div style="font-size:11px;color:#6b7280">${wishData.pref}</div>` : ""}
      ${wishData.address ? `<div style="font-size:10px;color:#9ca3af">${wishData.address}</div>` : ""}
      <div style="margin-top:6px;display:flex;gap:8px;align-items:center">
        <span id="iw-wish-back-${wishId}" style="font-size:10px;color:#16a34a;cursor:pointer;text-decoration:underline;font-weight:bold">一覧へ戻る</span>
        <span id="iw-wish-edit-${wishId}" style="font-size:10px;color:#6b7280;cursor:pointer;text-decoration:underline">位置修正</span>
      </div>
      ${rrimLink}
    </div>`);
    iw.open(mapInstanceRef.current, wMarker);
    google.maps.event.addListenerOnce(iw, "domready", () => {
      const backBtn = document.getElementById(`iw-wish-back-${wishId}`);
      if (backBtn) backBtn.addEventListener("click", () => {
        iw.close();
        (window as any).__goToWishlist?.();
      });
      const editBtn = document.getElementById(`iw-wish-edit-${wishId}`);
      if (editBtn) editBtn.addEventListener("click", () => {
        iw.close();
        const lat = wMarker.getPosition()?.lat() ?? wishData.lat;
        const lng = wMarker.getPosition()?.lng() ?? wishData.lng;
        setCoordLatLng(lat && lng ? { lat, lng } : null);
        setEditingCoord({ ...wishData, _collection: "wishes" });
      });
    });
  };

  // マーカー更新
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return;
    const google = (window as any).google;
    markersRef.current.forEach(m => m.setMap(null)); markersRef.current = [];

    const markerColor = (r: number) =>
      r >= 5 ? "#B7410E" : r >= 4 ? "#d97706" : r >= 3 ? "#7c6a56" : "#9ca3af";

    const term = mapSearch.trim().toLowerCase();
    const filtered = term
      ? castles.filter(c => (c.name+(c.aka||"")+(c.pref||"")).toLowerCase().includes(term))
      : castles;

    filtered.forEach((castle) => {
      let lat: number, lng: number;
      if (castle.lat && castle.lng) { lat = castle.lat; lng = castle.lng; }
      else {
        const coords = PREF_COORDS[castle.pref]; if (!coords) return;
        const h = stableHash(castle.id || castle.name);
        lat = coords[0] + (((h & 0xff) - 128) / 128) * 0.22;
        lng = coords[1] + ((((h >> 8) & 0xff) - 128) / 128) * 0.22;
      }

      const isBattlefield = castle.recordType === "battlefield";
      const rating = castle.rating || 3;
      const color = markerColor(rating);

      // SVGピンマーカー（城は🏯、合戦地は⚔️を中に入れた目立つピン型）
      const pinSize = 36 + (rating - 1) * 3; // 評価に応じて36〜48px
      const emoji = isBattlefield ? "⚔️" : "🏯";
      const svgPin = `<svg xmlns="http://www.w3.org/2000/svg" width="${pinSize}" height="${pinSize + 10}" viewBox="0 0 48 58">
        <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.4)"/>
        </filter>
        <path d="M24 0C13.5 0 5 8.5 5 19c0 14 19 39 19 39s19-25 19-39C43 8.5 34.5 0 24 0z"
          fill="${color}" stroke="#fff" stroke-width="2.5" filter="url(#shadow)"/>
        <circle cx="24" cy="19" r="11" fill="rgba(255,255,255,0.9)"/>
        <text x="24" y="24" text-anchor="middle" font-size="13">${emoji}</text>
      </svg>`;
      const svgUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svgPin);

      const marker = new google.maps.Marker({
        position: { lat, lng },
        map: mapInstanceRef.current,
        icon: {
          url: svgUrl,
          scaledSize: new google.maps.Size(pinSize, pinSize + 10),
          anchor: new google.maps.Point(pinSize / 2, pinSize + 10), // ピンの先端を座標に合わせる
        },
        title: castle.name,
        optimized: false, // SVGはoptimized:falseが必要
        zIndex: rating * 10, // 高評価が手前に
      });

      marker.addListener("click", () => { const latest = castlesRef.current.find((c: any) => c.id === castle.id) || castle; openInfoWindow(latest, marker); });
      (marker as any)._castleId = castle.id;
      markersRef.current.push(marker);
    });

    // ウィッシュリストマーカー（緑ピン）
    if (wishes && wishes.length > 0) {
      const wishFiltered = term
        ? wishes.filter((w: any) => (w.name+(w.pref||"")).toLowerCase().includes(term))
        : wishes;

      const placeWishMarker = (wish: any, lat: number, lng: number) => {
        const emoji = wish.wishType === "battlefield" ? "⚔️" : "🏯";
        const svgWish = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 48 58">
          <filter id="ws" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.3)"/>
          </filter>
          <path d="M24 0C13.5 0 5 8.5 5 19c0 14 19 39 19 39s19-25 19-39C43 8.5 34.5 0 24 0z"
            fill="#16a34a" stroke="#fff" stroke-width="2.5" filter="url(#ws)"/>
          <circle cx="24" cy="19" r="11" fill="rgba(255,255,255,0.9)"/>
          <text x="24" y="24" text-anchor="middle" font-size="12">${emoji}</text>
        </svg>`;
        const wUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svgWish);
        const wMarker = new google.maps.Marker({
          position: { lat, lng }, map: mapInstanceRef.current,
          icon: { url: wUrl, scaledSize: new google.maps.Size(34, 44), anchor: new google.maps.Point(17, 44) },
          title: wish.name, optimized: false, zIndex: 1,
        });
        // クリック時は常にwishesRef（最新データ）から取得してポップアップ表示
        wMarker.addListener("click", () => {
          const latestWish = (wishesRef.current || []).find((w: any) => w.id === wish.id) || wish;
          openWishInfoWindow(latestWish, wMarker);
        });
        (wMarker as any)._wishId = wish.id;
        markersRef.current.push(wMarker);
      };

      const geocoder = new google.maps.Geocoder();
      wishFiltered.forEach((wish: any) => {
        if (wish.lat && wish.lng) {
          // 座標済み：そのまま表示
          placeWishMarker(wish, wish.lat, wish.lng);
        } else if (wish.address || wish.pref) {
          // 住所からジオコード（表示のみ・DBには保存しない）
          const query = wish.address
            ? (wish.pref && !wish.address.startsWith(wish.pref) ? wish.pref + wish.address : wish.address)
            : `${wish.pref} ${wish.name}`;
          // すでにジオコード済みならスキップ（DBへの保存→wishes更新→再実行のループ防止）
          if (geocodedWishIdsRef.current.has(wish.id)) return;
          geocodedWishIdsRef.current.add(wish.id);
          geocoder.geocode({ address: query, region: "jp" }, async (results: any, status: any) => {
            if (status === "OK" && results?.[0]) {
              const loc = results[0].geometry.location;
              const lat = loc.lat(), lng = loc.lng();
              placeWishMarker(wish, lat, lng);
              // 取得した座標をDBに保存（次回から座標ありとして即表示）
              try {
                const ref = doc(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes", wish.id);
                await setDoc(ref, { ...wish, lat, lng, updatedAt: new Date().toISOString() });
              } catch (e) { console.error("wish座標保存失敗", e); }
            } else {
              // ジオコード失敗時は都道府県中心にフォールバック（DBには保存しない）
              geocodedWishIdsRef.current.delete(wish.id); // 失敗時はRefから削除して次回再試行可能に
              const coords = PREF_COORDS[wish.pref];
              if (coords) {
                const h = stableHash(wish.id || wish.name);
                const lat = coords[0] + (((h & 0xff) - 128) / 128) * 0.15;
                const lng = coords[1] + ((((h >> 8) & 0xff) - 128) / 128) * 0.15;
                placeWishMarker(wish, lat, lng);
              }
            }
          });
        }
      });
    }

    if (term && markersRef.current.length === 1) {
      const pos = markersRef.current[0].getPosition();
      mapInstanceRef.current.setCenter(pos);
      mapInstanceRef.current.setZoom(13);
      openInfoWindow(filtered[0], markersRef.current[0]);
    } else if (term && markersRef.current.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      markersRef.current.forEach(m => bounds.extend(m.getPosition()));
      mapInstanceRef.current.fitBounds(bounds);
    }
  }, [castles, wishes, mapReady, mapSearch]);

  // 座標編集マップ
  useEffect(() => {
    if (!editingCoord) return;
    const google = (window as any).google;
    setTimeout(() => {
      if (!coordMapRef.current || coordMapInstanceRef.current) return;
      const initLat = coordLatLng?.lat ?? 35.180;
      const initLng = coordLatLng?.lng ?? 136.907;
      const cmap = new google.maps.Map(coordMapRef.current, {
        center: { lat: initLat, lng: initLng },
        zoom: 14,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: false,
        mapTypeControlOptions: {
          mapTypeIds: ["roadmap", "satellite"],
          position: google.maps.ControlPosition.TOP_RIGHT,
          style: google.maps.MapTypeControlStyle.DROPDOWN_MENU,
        },
      });
      const cmarker = new google.maps.Marker({
        position: { lat: initLat, lng: initLng },
        map: cmap, draggable: true, title: editingCoord.name,
      });
      cmarker.addListener("dragend", () => {
        const pos = cmarker.getPosition();
        setCoordLatLng({ lat: pos.lat(), lng: pos.lng() });
      });
      cmap.addListener("click", (e: any) => {
        cmarker.setPosition(e.latLng);
        setCoordLatLng({ lat: e.latLng.lat(), lng: e.latLng.lng() });
      });
      coordMapInstanceRef.current = cmap;
    }, 100);
    return () => { coordMapInstanceRef.current = null; };
  }, [editingCoord]);

  // ─── 現在地周辺の城 ─────────────────────────────────
  const locate = () => {
    setNearbyOpen(true); setRrimPanel(false);
    if (!navigator.geolocation) {
      setLocStatus("error"); setLocError("このブラウザでは位置情報を利用できません");
      return;
    }
    setLocStatus("loading"); setLocError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(p); setLocStatus("idle");
        setSearchOrigin({ ...p, mode: "gps" });
        const map = mapInstanceRef.current;
        if (map) { map.setCenter(p); map.setZoom(zoomForRadius(radiusKm)); }
      },
      (err) => {
        setLocStatus("error");
        setLocError(err.code === 1
          ? "位置情報の利用が許可されていません。ブラウザやスマホの設定で許可してください。"
          : "現在地を取得できませんでした。電波の良い場所でもう一度お試しください。");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  };

  // いま地図に表示している中心を基準に、周辺の城を探す（地図は動かさない）
  const searchHere = () => {
    const map = mapInstanceRef.current; if (!map) return;
    const c = map.getCenter(); if (!c) return;
    setLocStatus("idle"); setLocError("");
    setSearchOrigin({ lat: c.lat(), lng: c.lng(), mode: "map" });
    setNearbyOpen(true); setRrimPanel(false);
    // 引きすぎて範囲が見えないときだけ寄る
    if ((map.getZoom() || 0) < zoomForRadius(radiusKm) - 1) map.setZoom(zoomForRadius(radiusKm));
  };

  // シートを開いている間、地図を動かすたびに「いまの中心」を記録（「この付近を探す」表示の判定用）
  useEffect(() => {
    if (!mapReady || !nearbyOpen || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const update = () => { const c = map.getCenter(); if (c) setViewCenter({ lat: c.lat(), lng: c.lng() }); };
    update();
    const l = map.addListener("idle", update);
    return () => { l.remove(); };
  }, [mapReady, nearbyOpen]);

  // 範囲を変えたら、その範囲が見える縮尺にする
  useEffect(() => {
    if (!nearbyOpen || !searchOrigin || !mapInstanceRef.current) return;
    mapInstanceRef.current.setCenter({ lat: searchOrigin.lat, lng: searchOrigin.lng });
    mapInstanceRef.current.setZoom(zoomForRadius(radiusKm));
  }, [radiusKm]);

  // 訪問済み・行きたいと重複しない、周辺の城（近い順）
  const nearbyItems = useMemo<NearbyItem[]>(() => {
    if (!searchOrigin) return [];
    const known: { n: string; lat: number | null; lng: number | null }[] = [];
    [...(castles || []), ...(wishes || [])].forEach((c: any) => {
      const lat = typeof c.lat === "number" ? c.lat : null;
      const lng = typeof c.lng === "number" ? c.lng : null;
      const nm = String(c.name || "").replace(/\s/g, "");
      known.push({ n: normCastleName(nm), lat, lng });
      if (MEIJO_ALIAS[nm]) known.push({ n: normCastleName(MEIJO_ALIAS[nm]), lat, lng }); // 別名（鶴ヶ城＝会津若松城 など）
    });
    const isKnown = (name: string, lat: number, lng: number): boolean => {
      const n = normCastleName(name);
      return known.some((k) =>
        (n.length >= 2 && k.n === n) ||
        (k.lat !== null && k.lng !== null && distKm({ lat: k.lat, lng: k.lng }, { lat, lng }) < 0.3));
    };
    const out: NearbyItem[] = [];
    (wishes || []).forEach((w: any) => {
      if (typeof w.lat !== "number" || typeof w.lng !== "number") return;
      const km = distKm(searchOrigin, { lat: w.lat, lng: w.lng });
      if (km > radiusKm) return;
      out.push({ key: `w-${w.id}`, kind: "wish", name: w.name, pref: w.pref || "", lat: w.lat, lng: w.lng, km, badge: "行きたい", wish: w });
    });
    (osmCastles || []).forEach((c, i) => {
      const km = distKm(searchOrigin, c);
      if (km > radiusKm) return;
      if (isKnown(c.name, c.lat, c.lng) || (c.meijo && isKnown(c.meijo, c.lat, c.lng))) return;
      const cat = c.meijo ? detectMeijo(c.meijo) : "";
      out.push({
        key: `o-${i}`, kind: c.meijo ? "meijo" : "osm", name: c.meijo || c.name, pref: c.pref,
        lat: c.lat, lng: c.lng, km, conf: c.conf, meijo: c.meijo,
        badge: c.meijo ? (cat || "名城") : (c.conf === "A" ? "城跡" : "城跡?"),
      });
    });
    out.sort((a, b) => a.km - b.km);
    return out;
  }, [searchOrigin, radiusKm, castles, wishes, osmCastles]);

  const showNearbyInfo = (it: NearbyItem, marker: any) => {
    const iw = infoWindowRef.current; const map = mapInstanceRef.current;
    if (!iw || !map) return;
    iw.setContent(`<div style="font-family:sans-serif;padding:2px 4px 4px 0;min-width:120px;max-width:200px">
      <div style="font-weight:900;font-size:13px;color:#374151">${escapeHtml(it.name)}</div>
      <div style="font-size:10px;color:#6b7280">${escapeHtml(it.badge)}${it.pref ? " ・ " + escapeHtml(it.pref) : ""} ・ ${formatDist(it.km)}</div>
      ${rrimLinkHtml(it.lat, it.lng)}
    </div>`);
    iw.open(map, marker);
  };

  const focusNearby = (it: NearbyItem) => {
    const map = mapInstanceRef.current; if (!map) return;
    map.panTo({ lat: it.lat, lng: it.lng });
    map.setZoom(Math.max(map.getZoom() || 0, 14));
    const marker = it.kind === "wish"
      ? markersRef.current.find((m) => (m as any)._wishId === it.wish?.id)
      : nearbyMarkersRef.current.find((m) => (m as any)._nearbyKey === it.key);
    if (!marker) return;
    if (it.kind === "wish") openWishInfoWindow(it.wish, marker); else showNearbyInfo(it, marker);
  };

  // 周辺の城・現在地・検索範囲のマーカー（行きたいは既存の緑ピンで表示済みなので重ねない）
  useEffect(() => {
    if (!mapReady || !nearbyOpen || !searchOrigin || !mapInstanceRef.current) return;
    const google = (window as any).google;
    const map = mapInstanceRef.current;
    // 検索範囲の円
    const circle = new google.maps.Circle({
      map, center: { lat: searchOrigin.lat, lng: searchOrigin.lng }, radius: radiusKm * 1000,
      strokeColor: "#B7410E", strokeOpacity: 0.55, strokeWeight: 1.5,
      fillColor: "#B7410E", fillOpacity: 0.05, clickable: false, zIndex: 1,
    });
    // 地図の中心で探しているときは、中心に目印を出す
    let centerMarker: any = null;
    if (searchOrigin.mode === "map") {
      centerMarker = new google.maps.Marker({
        position: { lat: searchOrigin.lat, lng: searchOrigin.lng }, map, clickable: false, zIndex: 1500,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 5, fillColor: "#B7410E", fillOpacity: 0.9, strokeColor: "#ffffff", strokeWeight: 2 },
      });
    }
    // 現在地（青い点）：取得できているときは、地図の中心で探していても出す
    if (userPos) {
      userMarkerRef.current = new google.maps.Marker({
        position: userPos, map, title: "現在地", zIndex: 2000,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#4285F4", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 },
      });
    }
    nearbyItems.forEach((it) => {
      if (it.kind === "wish") return;
      const color = it.kind === "meijo" ? "#d97706" : it.conf === "A" ? "#2563eb" : "#94a3b8";
      const m = new google.maps.Marker({
        position: { lat: it.lat, lng: it.lng }, map, title: it.name, zIndex: 50,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 },
      });
      m.addListener("click", () => showNearbyInfo(it, m));
      (m as any)._nearbyKey = it.key;
      nearbyMarkersRef.current.push(m);
    });
    return () => {
      circle.setMap(null);
      if (centerMarker) centerMarker.setMap(null);
      nearbyMarkersRef.current.forEach((m) => m.setMap(null));
      nearbyMarkersRef.current = [];
      if (userMarkerRef.current) { userMarkerRef.current.setMap(null); userMarkerRef.current = null; }
    };
  }, [nearbyItems, nearbyOpen, mapReady, userPos, searchOrigin, radiusKm]);

  const nearbyBadgeClass = (it: NearbyItem): string =>
    it.kind === "wish" ? "bg-green-50 text-green-700 border-green-200"
    : it.kind === "meijo" ? "bg-amber-50 text-amber-700 border-amber-200"
    : it.conf === "A" ? "bg-blue-50 text-blue-700 border-blue-200"
    : "bg-stone-50 text-stone-500 border-stone-200";

  // いま表示している地図の中心を、Q地図（1mメッシュの赤色立体地図）で開く
  const openQchizu = () => {
    const map = mapInstanceRef.current; if (!map) return;
    const c = map.getCenter(); if (!c) return;
    const z = Math.min(17, Math.max(14, Math.round(map.getZoom() || 15)));
    window.open(qchizuRrimUrl(c.lat(), c.lng(), z), "_blank", "noopener,noreferrer");
  };

  // 地図をドラッグ・タップ・拡大縮小したら、赤色立体のパネルは自動で閉じる（地図を見やすくするため）
  useEffect(() => {
    if (!mapReady || !rrimPanel || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const close = () => setRrimPanel(false);
    const ls = [map.addListener("dragstart", close), map.addListener("click", close), map.addListener("zoom_changed", close)];
    return () => { ls.forEach((l: any) => l.remove()); };
  }, [rrimPanel, mapReady]);

  // 赤色立体地図：地理院タイル（全国・ズーム2〜14）を地図に重ねる
  useEffect(() => {
    if (!mapReady || !rrimOn || !mapInstanceRef.current) return;
    const google = (window as any).google;
    const overlays = mapInstanceRef.current.overlayMapTypes;
    const layer = makeGsiTileLayer(google, "sekishoku", 2, 14, rrimOpacity);
    overlays.push(layer);
    rrimLayerRef.current = layer;
    return () => {
      const i = overlays.getArray().indexOf(layer);
      if (i >= 0) overlays.removeAt(i);
      rrimLayerRef.current = null;
    };
  }, [rrimOn, mapReady]);
  useEffect(() => { rrimLayerRef.current?.setOpacity(rrimOpacity); }, [rrimOpacity]);

  // 地図を基準点から大きく動かしたら「この付近の城を探す」を出す
  const showReSearch = nearbyOpen && locStatus !== "loading" && !!viewCenter &&
    (!searchOrigin || distKm(viewCenter, searchOrigin) > Math.max(1, radiusKm * 0.4));

  const filteredCount = mapSearch.trim()
    ? castles.filter(c => (c.name+(c.aka||"")+(c.pref||"")).toLowerCase().includes(mapSearch.trim().toLowerCase())).length
    : castles.length;

  return (
    <div className="relative" style={{ height: "calc(100vh - 120px)" }}>
      {!mapReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-50 z-10">
          <Loader2 className="animate-spin text-stone-300 mb-3" size={32} />
          <span className="text-xs font-black text-stone-300 uppercase tracking-widest">マップ読み込み中...</span>
        </div>
      )}
      <div ref={mapRef} className="w-full h-full" />
      {mapReady && (
        <>
        {/* 検索バー + 地図切り替えボタン（上部中央） */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[10] flex items-start gap-2" style={{ width: "calc(50% + 56px)", minWidth: "220px", maxWidth: "324px" }}>
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" size={13} />
              <input ref={mapSearchRef} type="text" placeholder="城名・県名..."
                className="w-full pl-7 pr-6 py-2 bg-white/95 backdrop-blur-sm rounded-xl text-xs border border-stone-200 shadow-md outline-none focus:border-amber-300"
                value={mapSearch} onChange={(e) => setMapSearch(e.target.value)} />
              {mapSearch && (
                <button onClick={() => setMapSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700">
                  <X size={12} />
                </button>
              )}
            </div>
            {/* 地図/航空写真 切り替えボタン */}
            <button
              onClick={() => setMapType(t => t === "roadmap" ? "satellite" : "roadmap")}
              className="shrink-0 h-[33px] px-2.5 bg-white/95 backdrop-blur-sm rounded-xl border border-stone-200 shadow-md text-[10px] font-black text-stone-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition-all whitespace-nowrap flex items-center gap-1"
              title={mapType === "roadmap" ? "航空写真に切り替え" : "地図に切り替え"}
            >
              {mapType === "roadmap" ? "🛰 衛星" : "🗺 地図"}
            </button>
            {mapSearch && (
              <div className="absolute top-full left-0 mt-1 text-center text-[10px] font-black text-stone-500 bg-white/90 rounded-lg py-0.5 shadow" style={{ width: "calc(100% - 64px)" }}>{filteredCount} 件</div>
            )}
          </div>

          {/* 右側ボタン群（検索バーの下）：赤色立体地図／近くの城 */}
          <div className="absolute top-14 right-3 z-[10] flex flex-col items-end gap-1.5">
            <button onClick={() => setRrimPanel((v) => !v)}
              className={`flex items-center gap-1 h-[30px] px-2.5 rounded-xl border shadow-md text-[10px] font-black whitespace-nowrap transition-all ${
                rrimPanel || rrimOn ? "bg-[#B7410E] text-white border-[#B7410E]" : "bg-white/95 backdrop-blur-sm text-stone-600 border-stone-200 hover:bg-red-50 hover:border-red-300 hover:text-red-700"
              }`}
              title="赤色立体地図（山城などの地形の痕跡が見やすくなります）">
              {rrimOn ? "⛰ 赤色立体 ON" : "⛰ 赤色立体"}
            </button>
            {rrimOn && (
              <button onClick={() => setRrimOn(false)}
                className="flex items-center gap-1 h-[28px] px-2.5 bg-white text-[#B7410E] border border-[#B7410E] rounded-xl shadow-md text-[10px] font-black whitespace-nowrap hover:bg-red-50 transition-all">
                ✕ 赤色立体を消す
              </button>
            )}
            {rrimPanel && (
              <div className="w-[176px] bg-white/95 backdrop-blur-sm rounded-xl border border-stone-200 shadow-md px-2.5 py-2">
                <button onClick={openQchizu}
                  className="w-full py-1.5 bg-[#B7410E] text-white rounded-lg text-[10px] font-black hover:bg-[#9a370c] transition-all">
                  🔍 1m版をQ地図で開く ↗
                </button>
                <p className="mt-1 text-[8px] leading-snug text-stone-500 font-bold">
                  航空レーザ測量の詳細版。いま表示中の場所を別タブで開きます。
                </p>
                <div className="my-1.5 border-t border-stone-100" />
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={rrimOn} onChange={(e) => setRrimOn(e.target.checked)} className="accent-[#B7410E]" />
                  <span className="text-[10px] font-black text-stone-600 leading-tight">全国版(10m)を重ねる</span>
                </label>
                {rrimOn && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[9px] font-black text-stone-500 shrink-0">濃さ</span>
                    <input type="range" min={30} max={100} step={10} value={Math.round(rrimOpacity * 100)}
                      onChange={(e) => setRrimOpacity(Number(e.target.value) / 100)}
                      className="flex-1 min-w-0 accent-[#B7410E]" />
                  </div>
                )}
              </div>
            )}
            {!nearbyOpen && (
              <>
                <button onClick={locate}
                  className="flex items-center gap-1 h-[30px] px-2.5 bg-white/95 backdrop-blur-sm rounded-xl border border-stone-200 shadow-md text-[10px] font-black text-stone-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition-all whitespace-nowrap"
                  title="現在地の周辺にある城を表示">
                  📍 現在地
                </button>
                <button onClick={searchHere}
                  className="flex items-center gap-1 h-[30px] px-2.5 bg-white/95 backdrop-blur-sm rounded-xl border border-stone-200 shadow-md text-[10px] font-black text-stone-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition-all whitespace-nowrap"
                  title="いま表示している地図の中心の周辺にある城を表示">
                  🗺 この辺り
                </button>
              </>
            )}
          </div>

          {rrimOn && (
            <div className="absolute bottom-[24px] left-2 z-[5] max-w-[70%] text-[8px] leading-tight font-bold text-stone-600 bg-white/75 rounded px-1 py-0.5">
              <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer" className="underline">国土地理院</a>
              ・赤色立体地図：アジア航測（特許第3670274号等）
            </div>
          )}

          {/* 地図を動かしたあとの再検索ボタン */}
          {showReSearch && (
            <button onClick={searchHere}
              className="absolute top-14 left-3 z-[15] flex items-center gap-1 h-[33px] px-4 bg-[#B7410E] text-white rounded-full shadow-lg text-[11px] font-black whitespace-nowrap hover:bg-[#9a370c] transition-all">
              🔍 この付近の城を探す
            </button>
          )}

          {/* 近くの城シート（下部） */}
          {nearbyOpen && (
            <div className="absolute left-0 right-0 bottom-0 z-[20] bg-white rounded-t-[24px] shadow-[0_-4px_24px_rgba(0,0,0,0.18)] flex flex-col" style={{ maxHeight: "46%" }}>
              <div className="px-4 pt-3 pb-2 shrink-0 border-b border-stone-100">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button onClick={locate}
                      className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all ${
                        searchOrigin?.mode === "gps" ? "bg-stone-800 text-white border-stone-800" : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                      }`}>📍 現在地</button>
                    <button onClick={searchHere}
                      className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all ${
                        searchOrigin?.mode === "map" ? "bg-stone-800 text-white border-stone-800" : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                      }`}>🗺 地図の中心</button>
                  </div>
                  <div className="flex items-center gap-2">
                    {searchOrigin && locStatus === "idle" && (
                      <span className="text-[10px] font-black text-stone-400">{nearbyItems.length}件</span>
                    )}
                    <button onClick={() => setNearbyOpen(false)} className="p-1.5 text-stone-400 hover:text-stone-800 bg-stone-50 rounded-full"><X size={14} /></button>
                  </div>
                </div>
                <div className="flex gap-1.5 mt-2">
                  {[5, 10, 20, 50].map((km) => (
                    <button key={km} onClick={() => setRadiusKm(km)}
                      className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all ${
                        radiusKm === km ? "bg-[#B7410E] text-white border-[#B7410E]" : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                      }`}>{km}km</button>
                  ))}
                </div>
              </div>
              <div className="overflow-y-auto flex-1 px-3 py-1">
                {locStatus === "loading" && (
                  <div className="flex items-center justify-center gap-2 py-6 text-stone-400 text-xs font-black">
                    <Loader2 className="animate-spin" size={16} /> 現在地を取得中...
                  </div>
                )}
                {locStatus === "error" && (
                  <p className="text-[11px] text-rose-500 font-bold py-3 px-2 leading-relaxed">
                    {locError}<br />
                    <span className="text-stone-400">地図を動かして「🗺 地図の中心」を押すと、表示中の場所の周辺を探せます。</span>
                  </p>
                )}
                {locStatus === "idle" && searchOrigin && nearbyItems.length === 0 && (
                  <p className="text-[11px] text-stone-400 font-bold py-4 px-2 leading-relaxed">
                    半径{radiusKm}km以内に、未登録の城はありません。範囲を広げてみてください。
                  </p>
                )}
                {locStatus !== "loading" && searchOrigin && nearbyItems.slice(0, 50).map((it) => (
                  <div key={it.key} className="flex items-center gap-2 py-2 border-b border-stone-50 last:border-0">
                    <button onClick={() => focusNearby(it)} className="flex-1 min-w-0 text-left">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border ${nearbyBadgeClass(it)}`}>{it.badge}</span>
                        <span className="text-[10px] text-stone-400 font-bold truncate">{it.pref ? `${it.pref} ・ ` : ""}{formatDist(it.km)}</span>
                      </div>
                      <p className="text-[13px] font-black text-stone-800 truncate">{it.name}</p>
                    </button>
                    {it.kind !== "wish" && (
                      <button onClick={() => onNearbyAddWish?.(it)}
                        className="shrink-0 flex items-center gap-1 py-1.5 px-2.5 bg-green-50 text-green-700 border border-green-200 rounded-full text-[10px] font-black hover:bg-green-100 transition-all">
                        <Heart size={11} /> 行きたい
                      </button>
                    )}
                    <button onClick={() => (it.kind === "wish" ? onWishVisited?.(it.wish) : onNearbyVisited?.(it))}
                      className="shrink-0 flex items-center gap-1 py-1.5 px-2.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-black hover:bg-amber-100 transition-all">
                      <CheckCircle size={11} /> 訪問済み
                    </button>
                  </div>
                ))}
              </div>
              <p className="px-4 py-1.5 text-[9px] text-stone-400 border-t border-stone-100 shrink-0 leading-snug">
                距離は{searchOrigin?.mode === "map" ? "地図の中心" : "現在地"}から測っています ／ 城跡データ © OpenStreetMap contributors ／ 「城跡?」は名前からの推定で、城と無関係な場所を含むことがあります
              </p>
            </div>
          )}

          {/* 凡例（左下） */}
          <div className={`absolute bottom-10 left-3 bg-white/90 backdrop-blur-sm rounded-xl px-3 py-2.5 shadow-md border border-stone-200 z-[10] ${nearbyOpen ? "hidden" : ""}`}>
            <p className="text-[9px] font-black text-stone-400 uppercase tracking-widest mb-1.5">評価</p>
            {[
              { color: "#B7410E", label: "★★★★★" },
              { color: "#d97706", label: "★★★★" },
              { color: "#7c6a56", label: "★★★" },
              { color: "#9ca3af", label: "★★以下" },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-2 mb-1 last:mb-0">
                <div style={{ background: color, width: 12, height: 12, borderRadius: "50%", border: "2px solid white", boxShadow: "0 1px 3px rgba(0,0,0,0.3)", flexShrink: 0 }} />
                <span className="text-[10px] font-bold text-stone-600">{label}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 手動座標編集モーダル */}
      {editingCoord && (
        <div className="absolute inset-0 bg-stone-900/70 z-[2000] flex items-end md:items-center justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-[32px] md:rounded-[32px] shadow-2xl flex flex-col" style={{ maxHeight: "92vh" }}>
            <div className="px-6 py-4 border-b border-stone-100 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-black text-stone-900">{editingCoord.name}</h3>
                <p className="text-[10px] text-stone-400 mt-0.5">マーカーをドラッグ、または地図をタップして位置を指定</p>
              </div>
              <button onClick={() => { setEditingCoord(null); setCoordLatLng(null); }}
                className="p-2 text-stone-300 hover:text-stone-800 bg-stone-50 rounded-full"><X size={20} /></button>
            </div>
            <div ref={coordMapRef} style={{ flexGrow: 1, minHeight: "420px" }} />
            <div className="p-4 space-y-3 shrink-0">
              {coordLatLng && (
                <p className="text-[11px] text-stone-400 text-center font-mono">
                  {coordLatLng.lat.toFixed(6)}, {coordLatLng.lng.toFixed(6)}
                </p>
              )}
              <button onClick={async () => {
                if (!coordLatLng) return;
                const col = editingCoord._collection || "castles";
                const { _collection, ...saveData } = editingCoord;
                const ref = doc(db, "artifacts", appId, "users", FIXED_USER_ID, col, saveData.id);
                await setDoc(ref, { ...saveData, lat: coordLatLng.lat, lng: coordLatLng.lng, manualCoord: true, updatedAt: new Date().toISOString() });
                // wishの場合はジオコード済みキャッシュをクリアして次回再表示に備える
                if (col === "wishes") geocodedWishIdsRef.current.delete(saveData.id);
                setEditingCoord(null); setCoordLatLng(null);
              }} className="w-full bg-[#B7410E] text-white py-3 rounded-[18px] font-black text-sm hover:bg-[#9a3509] transition-all">
                この位置で保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



// ─── ウィッシュリストページ ─────────────────────────────

const WishlistPage = ({ wishes, castles, onEdit, onDelete, onVisited, onMapFocus, onMeijoVisited, onMeijoMapFocus }: {
  wishes: any[];
  castles: any[];
  onEdit: (w: any) => void;
  onDelete: (id: string, name: string) => void;
  onVisited: (w: any) => void;
  onMapFocus: (id: string) => void;
  onMeijoVisited: (entry: MeijoEntry, category: MeijoCategory) => void;
  onMeijoMapFocus: (entry: MeijoEntry) => void;
}) => {
  const [sortKey, setSortKey] = useState<WishSortKey>("priority");
  const [showHyaku, setShowHyaku] = useState(true);
  const [showZoku, setShowZoku] = useState(true);

  const sorted = useMemo(() => {
    return [...wishes].sort((a, b) => {
      if (sortKey === "pref") {
        const pa = PREF_ORDER.indexOf(a.pref); const pb = PREF_ORDER.indexOf(b.pref);
        const va = pa === -1 ? 999 : pa; const vb = pb === -1 ? 999 : pb;
        if (va !== vb) return va - vb;
        return jaSort(a.name, b.name);
      } else {
        const pa = PRIORITY_ORDER[a.priority as WishPriority] ?? 1;
        const pb = PRIORITY_ORDER[b.priority as WishPriority] ?? 1;
        if (pa !== pb) return pa - pb;
        return jaSort(a.pref || "", b.pref || "");
      }
    });
  }, [wishes, sortKey]);

  // 城名でリスト照合のみ（訪問済み・行きたい両方の城名を除外）
  const visitedOrWishedNames = useMemo(() => {
    const s = new Set<string>();
    castles.forEach((c: any) => s.add(c.name));
    wishes.forEach((w: any) => s.add(w.name));
    return s;
  }, [castles, wishes]);

  // 未訪問の100名城・続100名城：城名照合のみ
  const unvisitedHyaku = useMemo(() =>
    HYAKU_LIST.filter(e => !visitedOrWishedNames.has(e.name)),
    [visitedOrWishedNames]);
  const unvisitedZoku = useMemo(() =>
    ZOKU_LIST.filter(e => !visitedOrWishedNames.has(e.name)),
    [visitedOrWishedNames]);

  if (wishes.length === 0) return (
    <div className="flex flex-col items-center justify-center py-32 text-stone-300">
      <Heart size={48} className="mb-4" />
      <p className="font-black text-sm">行きたい場所を追加しましょう</p>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 pb-28">
      {/* ソートボタン */}
      <div className="flex gap-2 mb-5">
        {([["priority","優先度順"],["pref","都道府県順"]] as [WishSortKey,string][]).map(([key, label]) => (
          <button key={key} onClick={() => setSortKey(key)}
            className={`px-4 py-1.5 rounded-full text-[11px] font-black border transition-all ${
              sortKey === key
                ? "bg-[#B7410E] text-white border-[#B7410E] shadow"
                : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
            }`}>{label}</button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sorted.map((w) => (
          <div key={w.id} className="bg-white border border-stone-200 rounded-[24px] p-5 shadow-sm hover:shadow-lg transition-all group">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex flex-wrap gap-1.5">
                {w.pref && (
                  <span className="text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    {w.pref}
                  </span>
                )}
                {w.wishType && (
                  <span className="text-[10px] font-black text-stone-600 bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-full">
                    {w.wishType === "battlefield" ? "古戦場" : "城"}
                  </span>
                )}
                <span className={`text-[10px] font-black px-2.5 py-1 rounded-full border ${PRIORITY_STYLE[w.priority as WishPriority] || PRIORITY_STYLE["中"]}`}>
                  {w.priority || "中"}
                </span>
                {w.meijoCategory === "100名城" && (
                  <span className="text-[10px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">
                    100名城
                  </span>
                )}
                {w.meijoCategory === "続100名城" && (
                  <span className="text-[10px] font-black text-stone-600 bg-stone-100 border border-stone-300 px-2.5 py-1 rounded-full">
                    続100名城
                  </span>
                )}
              </div>
            </div>
            <h3 className="text-lg font-black text-stone-900 leading-tight mb-1 flex items-center gap-1.5">
              <span className="truncate">{w.name}</span>
              <a href={`https://ja.wikipedia.org/wiki/${encodeURIComponent(w.name)}`}
                target="_blank" rel="noopener noreferrer"
                className="text-stone-200 hover:text-stone-600 transition-colors shrink-0">
                <ExternalLink size={13} />
              </a>
            </h3>
            {w.address && (
              <div className="flex items-start gap-1.5 mt-1 mb-1">
                <MapPin size={11} className="text-stone-300 mt-0.5 shrink-0" />
                <span className="text-[11px] text-stone-500 line-clamp-1">{w.address}</span>
              </div>
            )}
            {w.memo && (
              <p className="text-[11px] text-stone-500 italic bg-stone-50 rounded-xl px-3 py-2 mt-2 line-clamp-2 border border-stone-100">
                {w.memo}
              </p>
            )}
            <div className="flex gap-2 mt-4">
              <button onClick={() => onVisited(w)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[11px] font-black hover:bg-amber-100 transition-all">
                <CheckCircle size={13} /> 訪問済みへ
              </button>
              <button onClick={() => onMapFocus(w.id)}
                className="p-2 bg-stone-50 text-stone-400 hover:text-green-600 hover:bg-green-50 rounded-full transition-all" title="地図で見る">
                <Map size={14} />
              </button>
              <button onClick={() => onEdit(w)}
                className="p-2 bg-stone-50 text-stone-400 hover:text-stone-800 hover:bg-stone-100 rounded-full transition-all">
                <Edit3 size={14} />
              </button>
              <button onClick={() => onDelete(w.id, w.name)}
                className="p-2 bg-stone-50 text-stone-400 hover:text-rose-500 hover:bg-rose-50 rounded-full transition-all">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {/* ─── 未訪問の100名城・続100名城 ─── */}
      {(unvisitedHyaku.length > 0 || unvisitedZoku.length > 0) && (
        <div className="mt-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-px flex-1 bg-stone-200" />
            <span className="text-[11px] font-black text-stone-400 uppercase tracking-widest">未訪問の名城</span>
            <div className="h-px flex-1 bg-stone-200" />
          </div>
          <p className="text-[11px] text-stone-400 mb-5 text-center">個別登録・訪問済みを除いた100名城・続100名城です。訪問済みへ移動できます。</p>

          {/* 100名城セクション */}
          {unvisitedHyaku.length > 0 && (
            <div className="mb-6">
              <button
                onClick={() => setShowHyaku(v => !v)}
                className="flex items-center gap-2 mb-3 group">
                <span className="text-[11px] font-black text-amber-700 bg-amber-50 border border-amber-300 px-3 py-1 rounded-full">
                  🏅 100名城 未訪問 {unvisitedHyaku.length}城
                </span>
                <span className="text-[10px] text-stone-400">{showHyaku ? "▲ 閉じる" : "▼ 開く"}</span>
              </button>
              {showHyaku && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {unvisitedHyaku.map((entry) => (
                    <div key={entry.no}
                      className="bg-amber-50/60 border border-amber-100 rounded-[20px] p-4 flex items-center justify-between gap-3 hover:border-amber-300 transition-all">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[10px] font-black text-amber-600 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                            No.{entry.no}
                          </span>
                          <span className="text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full truncate">
                            {entry.pref}
                          </span>
                        </div>
                        <p className="font-black text-stone-800 text-sm flex items-center gap-1">
                          <span className="truncate">{entry.name}</span>
                          <a href={`https://ja.wikipedia.org/wiki/${encodeURIComponent(entry.name)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="text-stone-300 hover:text-stone-600 transition-colors shrink-0">
                            <ExternalLink size={13} />
                          </a>
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5">
                        <button onClick={() => onMeijoMapFocus(entry)}
                          className="p-1.5 bg-white/80 text-stone-400 hover:text-green-600 hover:bg-green-50 border border-stone-200 rounded-full transition-all" title="地図で見る">
                          <Map size={13} />
                        </button>
                      <button
                        onClick={() => onMeijoVisited(entry, "100名城")}
                        className="shrink-0 flex items-center gap-1 py-1.5 px-3 bg-amber-100 text-amber-700 border border-amber-300 rounded-full text-[10px] font-black hover:bg-amber-200 transition-all">
                        <CheckCircle size={11} /> 訪問済みへ
                      </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 続100名城セクション */}
          {unvisitedZoku.length > 0 && (
            <div className="mb-6">
              <button
                onClick={() => setShowZoku(v => !v)}
                className="flex items-center gap-2 mb-3 group">
                <span className="text-[11px] font-black text-stone-600 bg-stone-100 border border-stone-300 px-3 py-1 rounded-full">
                  🎖 続100名城 未訪問 {unvisitedZoku.length}城
                </span>
                <span className="text-[10px] text-stone-400">{showZoku ? "▲ 閉じる" : "▼ 開く"}</span>
              </button>
              {showZoku && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {unvisitedZoku.map((entry) => (
                    <div key={entry.no}
                      className="bg-stone-50/80 border border-stone-150 rounded-[20px] p-4 flex items-center justify-between gap-3 hover:border-stone-300 transition-all">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[10px] font-black text-stone-500 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-full">
                            No.{entry.no}
                          </span>
                          <span className="text-[10px] font-black text-stone-600 bg-stone-50 border border-stone-200 px-2 py-0.5 rounded-full truncate">
                            {entry.pref}
                          </span>
                        </div>
                        <p className="font-black text-stone-800 text-sm flex items-center gap-1">
                          <span className="truncate">{entry.name}</span>
                          <a href={`https://ja.wikipedia.org/wiki/${encodeURIComponent(entry.name)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="text-stone-300 hover:text-stone-600 transition-colors shrink-0">
                            <ExternalLink size={13} />
                          </a>
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5">
                        <button onClick={() => onMeijoMapFocus(entry)}
                          className="p-1.5 bg-white/80 text-stone-400 hover:text-green-600 hover:bg-green-50 border border-stone-200 rounded-full transition-all" title="地図で見る">
                          <Map size={13} />
                        </button>
                      <button
                        onClick={() => onMeijoVisited(entry, "続100名城")}
                        className="shrink-0 flex items-center gap-1 py-1.5 px-3 bg-stone-100 text-stone-600 border border-stone-300 rounded-full text-[10px] font-black hover:bg-stone-200 transition-all">
                        <CheckCircle size={11} /> 訪問済みへ
                      </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ─── メインアプリ ──────────────────────────────────────

export default function App() {
  const [castles, setCastles] = useState<any[]>([]);
  const [wishes, setWishes] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isWishFormOpen, setIsWishFormOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState<PageType>("list");
  const [recordTab, setRecordTab] = useState<RecordType>("castle");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "visitDate", direction: "desc" });
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const emptyForm = {
    name: "", aka: "", pref: "", province: "", address: "",
    visitDate: "", battleYear: "", rating: 5, memo: "", photo: "",
    recordType: "castle" as RecordType,
    lat: null as number | null, lng: null as number | null,
    manualCoord: false as boolean,
    meijoCategory: "" as MeijoCategory
  };
  // ③ 行きたいリストに住所追加
  const emptyWishForm = {
    name: "", pref: "", province: "", address: "", memo: "",
    priority: "中" as WishPriority, wishType: "castle" as RecordType,
    meijoCategory: "" as MeijoCategory
  };
  const [formData, setFormData] = useState<typeof emptyForm>(emptyForm);
  const [wishFormData, setWishFormData] = useState<typeof emptyWishForm>(emptyWishForm);
  const [editingWishId, setEditingWishId] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [focusCastleId, setFocusCastleId] = useState<string | null>(null);
  const [focusWishId, setFocusWishId] = useState<string | null>(null);
  const [focusMeijo, setFocusMeijo] = useState<MeijoEntry | null>(null);
  const [osmCastles, setOsmCastles] = useState<OsmCastle[]>([]);

  // マップのwishポップアップから行きたい一覧へ戻るためのコールバック（windowグローバルを使わない安全な実装）
  useEffect(() => {
    (window as any).__goToWishlist = () => setCurrentPage("wishlist");
    return () => { (window as any).__goToWishlist = null; };
  }, [setCurrentPage]);

  // 城跡データ（public/osm-castles.json）の読み込み。ファイルが無くてもアプリは通常通り動く
  useEffect(() => {
    fetch("/osm-castles.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (Array.isArray(d)) setOsmCastles(d as OsmCastle[]); })
      .catch(() => { /* 読み込めなければ「近くの城」は行きたいリストのみ */ });
  }, []);
  // 100名城・続100名城の座標（城名→座標）
  const meijoCoords = useMemo(() => {
    const m: Record<string, { lat: number; lng: number }> = {};
    osmCastles.forEach((c) => { if (c.meijo) m[c.meijo] = { lat: c.lat, lng: c.lng }; });
    return m;
  }, [osmCastles]);

  // ─── Firestore 読み込み（④ キャッシュ優先：初回もキャッシュから即表示） ──
  useEffect(() => {
    setLoading(true);
    const qCol = collection(db, "artifacts", appId, "users", FIXED_USER_ID, "castles");
    const unsub = onSnapshot(qCol,
      { includeMetadataChanges: false },
      (snap) => {
        setCastles(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false); // キャッシュからでもサーバーからでも即座に非表示
      },
      (err) => { console.error(err); setLoading(false); }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const qCol = collection(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes");
    const unsub = onSnapshot(qCol,
      (snap) => setWishes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.error(err)
    );
    return () => unsub();
  }, []);

  // ─── 検索 & ソート ────────────────────────────────────
  const processedData = useMemo(() => {
    let result = castles.filter((c) => {
      const matchType = (c.recordType || "castle") === recordTab;
      const matchSearch = (c.name+(c.aka||"")+(c.pref||"")+(c.province||"")+(c.address||"")+(c.memo||""))
        .toLowerCase().includes(searchTerm.toLowerCase());
      return matchType && matchSearch;
    });

    result.sort((a, b) => {
      let valA: any, valB: any;
      const dir = sortConfig.direction === "asc" ? 1 : -1;

      if (sortConfig.key === "pref") {
        // 都道府県はコード順（PREF_ORDER）、同一都道府県内は五十音順
        let pa = PREF_ORDER.indexOf(a.pref); if (pa === -1) pa = 999;
        let pb = PREF_ORDER.indexOf(b.pref); if (pb === -1) pb = 999;
        if (pa !== pb) return (pa - pb) * dir;
        return jaSort(a.name || "", b.name || "");
      } else if (sortConfig.key === "visitDate") {
        const toDate = (v: any) => { if (!v) return 0; if (v.toDate) return v.toDate().getTime(); return new Date(v).getTime(); };
        valA = toDate(a.visitDate); valB = toDate(b.visitDate);
      } else if (sortConfig.key === "rating") {
        valA = a.rating || 0; valB = b.rating || 0;
        if (valA !== valB) return (valA < valB ? -1 : 1) * dir;
        // ① 評価が同じ場合は五十音順
        return jaSort(a.name || "", b.name || "");
      } else if (sortConfig.key === "hyaku") {
        // 100名城：一致するものを先に、その中は都道府県順
        const aH = HYAKU_MEIJO.has(a.name) ? 0 : 1;
        const bH = HYAKU_MEIJO.has(b.name) ? 0 : 1;
        if (aH !== bH) return (aH - bH) * dir;
        const pa = PREF_ORDER.indexOf(a.pref); const pb = PREF_ORDER.indexOf(b.pref);
        return ((pa===-1?999:pa) - (pb===-1?999:pb));
      } else if (sortConfig.key === "zoku") {
        // 続100名城：一致するものを先に
        const aZ = ZOKU_MEIJO.has(a.name) ? 0 : 1;
        const bZ = ZOKU_MEIJO.has(b.name) ? 0 : 1;
        if (aZ !== bZ) return (aZ - bZ) * dir;
        const pa = PREF_ORDER.indexOf(a.pref); const pb = PREF_ORDER.indexOf(b.pref);
        return ((pa===-1?999:pa) - (pb===-1?999:pb));
      } else if (sortConfig.key === "genzon") {
        // 現存12天守：一致するものを先に
        const aG = GENZON_TENSHU.has(a.name) ? 0 : 1;
        const bG = GENZON_TENSHU.has(b.name) ? 0 : 1;
        if (aG !== bG) return (aG - bG) * dir;
        const pa = PREF_ORDER.indexOf(a.pref); const pb = PREF_ORDER.indexOf(b.pref);
        return ((pa===-1?999:pa) - (pb===-1?999:pb));
      } else if (sortConfig.key === "battleYear") {
        // ② 年順
        valA = parseInt(a.battleYear || "0"); valB = parseInt(b.battleYear || "0");
      } else {
        valA = (a[sortConfig.key]||"").toString(); valB = (b[sortConfig.key]||"").toString();
      }
      if (valA < valB) return -1 * dir;
      if (valA > valB) return 1 * dir;
      return 0;
    });
    return result;
  }, [castles, searchTerm, sortConfig, recordTab]);

  // ─── 写真選択 ─────────────────────────────────────────
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setPhotoError(""); setPhotoLoading(true);
    try {
      const result = await processPhoto(file);
      if (result.error) { setPhotoError(result.error); setPhotoPreview(""); setFormData((f) => ({ ...f, photo: "" })); }
      else { setPhotoPreview(result.data); setFormData((f) => ({ ...f, photo: result.data })); }
    } catch { setPhotoError("画像の処理に失敗しました。"); }
    finally { setPhotoLoading(false); if (photoInputRef.current) photoInputRef.current.value = ""; }
  };

  // ─── 住所から都道府県・旧国名を自動取得（REST API・SDKに依存しない） ──
  useEffect(() => {
    if (!formData.address || formData.address.length < 4) return;
    const timer = setTimeout(async () => {
      const result = await geocodeAddressForForm(formData.address);
      if (!result?.pref) return;
      const province = getProvinceFromPref(result.pref, result.city);
      setFormData(f => ({
        ...f,
        pref: result.pref,
        province: f.province ? f.province : province,
      }));
    }, 800);
    return () => clearTimeout(timer);
  }, [formData.address]);

  // ─── 城名から名城区分を自動検出（新規入力時のみ・編集時はopenFormで確定済み） ──
  useEffect(() => {
    if (editingId) return; // 編集時はopenForm側で確定済みなのでスキップ
    if (formData.recordType !== "castle" || !formData.name) return;
    const detected = detectMeijo(formData.name);
    setFormData(f => ({ ...f, meijoCategory: detected }));
  }, [formData.name, formData.recordType]);

  useEffect(() => {
    if (editingWishId) return; // 編集時はopenWishForm側で確定済みなのでスキップ
    if (wishFormData.wishType !== "castle" || !wishFormData.name) return;
    const detected = detectMeijo(wishFormData.name);
    setWishFormData(f => ({ ...f, meijoCategory: detected }));
  }, [wishFormData.name, wishFormData.wishType]);

  // ─── 訪問記録 保存 ────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault(); if (!formData.name || isSaving) return;
    setIsSaving(true);
    try {
      const ref = editingId
        ? doc(db, "artifacts", appId, "users", FIXED_USER_ID, "castles", editingId)
        : doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "castles"));

      // 手動修正済みの座標は上書きしない
      const isManual = formData.manualCoord === true;
      const needsGeocode = !isManual;

      let lat = formData.lat;
      let lng = formData.lng;

      if (needsGeocode) {
        const google = (window as any).google;
        if (!google?.maps?.Geocoder) {
          lat = null; lng = null;
        } else {
          try {
            // 15秒で強制終了するタイムアウトを設定
            const coordsPromise = resolveCoords(formData.name, formData.address, formData.pref);
            const timeoutPromise = new Promise<null>(res => setTimeout(() => res(null), 15000));
            const coords = await Promise.race([coordsPromise, timeoutPromise]);
            if (coords) { lat = coords.lat; lng = coords.lng; }
            else { lat = null; lng = null; }
          } catch { lat = null; lng = null; }
        }
      }

      // 保存時にリスト照合：一致すれば自動セット、不一致なら手動選択を尊重
      const detectedMeijo = formData.recordType === "castle" ? detectMeijo(formData.name) : "";
      const meijoCategoryFinal: MeijoCategory =
        detectedMeijo !== "" ? detectedMeijo : formData.meijoCategory;

      await setDoc(ref, {
        ...formData,
        lat, lng,
        meijoCategory: meijoCategoryFinal,
        visitDate: (formData.visitDate||"").replace(/\//g, "-"),
        updatedAt: new Date().toISOString()
      });
      setIsFormOpen(false); setEditingId(null); setFormData(emptyForm); setPhotoPreview(""); setPhotoError("");
    } catch (err) { console.error(err); }
    finally { setIsSaving(false); }
  };

  // ─── ウィッシュリスト 保存 ────────────────────────────
  const handleWishSave = async (e: React.FormEvent) => {
    e.preventDefault(); if (!wishFormData.name || isSaving) return;
    setIsSaving(true);
    try {
      const ref = editingWishId
        ? doc(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes", editingWishId)
        : doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes"));
      // 保存時にリスト照合：一致すれば自動セット、不一致なら手動選択を尊重
      const detectedWishMeijo = wishFormData.wishType === "castle" ? detectMeijo(wishFormData.name) : "";
      const wishMeijoCategoryFinal: MeijoCategory =
        detectedWishMeijo !== "" ? detectedWishMeijo : wishFormData.meijoCategory;

      await setDoc(ref, {
        ...wishFormData,
        meijoCategory: wishMeijoCategoryFinal,
        updatedAt: new Date().toISOString()
      });
      setIsWishFormOpen(false); setEditingWishId(null); setWishFormData(emptyWishForm);
    } catch (err) { console.error(err); }
    finally { setIsSaving(false); }
  };

  // ─── ウィッシュ → 訪問済みへ移動 ─────────────────────
  const handleMoveToVisited = async (w: any, opts?: { stay?: boolean }) => {
    const type: RecordType = w.wishType || "castle";
    if (!window.confirm(`「${w.name}」を訪問済みに移動しますか？`)) return;
    try {
      const ref = doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "castles"));
      await setDoc(ref, {
        name: w.name, pref: w.pref||"", province: w.province||"",
        address: w.address||"", aka: "", visitDate: "", battleYear: "",
        rating: 5, memo: w.memo||"", photo: "", recordType: type,
        // 行きたい城の座標・手動設定フラグ・名城区分も引き継ぐ
        lat: w.lat||null, lng: w.lng||null, manualCoord: w.manualCoord||false,
        meijoCategory: w.meijoCategory||"",
        updatedAt: new Date().toISOString(),
      });
      await deleteDoc(doc(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes", w.id));
      // 移動先カードを表示・ハイライト（地図の「近くの城」から使うときは画面を移動しない）
      if (!opts?.stay) {
        const newId = ref.id;
        setCurrentPage("list");
        setRecordTab(type);
        setSearchTerm("");
        setHighlightId(newId);
        setTimeout(() => {
          const el = document.getElementById(`castle-card-${newId}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 500);
      }
    } catch (err) { console.error(err); }
  };

  // ─── 未訪問名城カードから訪問済みへ ────────────────────
  const handleMeijoVisited = async (entry: MeijoEntry, category: MeijoCategory) => {
    if (!window.confirm(`「${entry.name}」を訪問済みに移動しますか？`)) return;
    try {
      const ref = doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "castles"));
      await setDoc(ref, {
        name: entry.name, pref: entry.pref, province: "", address: "",
        aka: "", visitDate: "", battleYear: "", rating: 5, memo: "", photo: "",
        recordType: "castle" as RecordType,
        lat: null, lng: null, manualCoord: false,
        meijoCategory: category,
        updatedAt: new Date().toISOString(),
      });
      const newId = ref.id;
      setCurrentPage("list");
      setRecordTab("castle");
      setSearchTerm("");
      setHighlightId(newId);
      setTimeout(() => {
        const el = document.getElementById(`castle-card-${newId}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 500);
    } catch (err) { console.error(err); }
  };

  // ─── 地図の「近くの城」から 行きたい／訪問済み に登録 ──────
  const handleNearbyAddWish = async (it: NearbyItem) => {
    try {
      const ref = doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes"));
      await setDoc(ref, {
        name: it.name, pref: it.pref || "", province: "", address: "",
        memo: "現在地周辺で発見", priority: "中", wishType: "castle" as RecordType,
        meijoCategory: detectMeijo(it.meijo || it.name),
        lat: it.lat, lng: it.lng,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) { console.error(err); }
  };

  const handleNearbyVisited = async (it: NearbyItem) => {
    if (!window.confirm(`「${it.name}」を訪問済みにしますか？（訪問日は今日になります）`)) return;
    try {
      const ref = doc(collection(db, "artifacts", appId, "users", FIXED_USER_ID, "castles"));
      await setDoc(ref, {
        name: it.name, pref: it.pref || "", province: "", address: "",
        aka: "", visitDate: todayLocal(), battleYear: "", rating: 5, memo: "", photo: "",
        recordType: "castle" as RecordType,
        lat: it.lat, lng: it.lng, manualCoord: false,
        meijoCategory: detectMeijo(it.meijo || it.name),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) { console.error(err); }
  };

  // ─── フォームを開く ───────────────────────────────────
  // 日付を YYYY-MM-DD に正規化（スラッシュ区切りや不完全な形式に対応）
  const normalizeDate = (v: any): string => {
    if (!v) return "";
    if (typeof v === "object" && v.toDate) v = v.toDate().toISOString().split("T")[0];
    const s = String(v).trim();
    // YYYY/MM/DD → YYYY-MM-DD
    const slashMatch = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (slashMatch) return `${slashMatch[1]}-${slashMatch[2].padStart(2,"0")}-${slashMatch[3].padStart(2,"0")}`;
    // YYYY-MM-DD はそのまま
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // その他はinput type=dateが認識できないので空欄に
    return "";
  };

  const openForm = (castle?: any) => {
    if (castle) {
      // 編集時：リストと照合してmeijoを反映（リストが正、不一致なら「なし」）
      const meijoCategory: MeijoCategory = castle.recordType !== "battlefield" ? detectMeijo(castle.name) : "";
      setFormData({
        ...emptyForm, ...castle,         // castleの値を展開
        visitDate: normalizeDate(castle.visitDate),
        lat: castle.lat ?? null,
        lng: castle.lng ?? null,
        meijoCategory,                   // 最後にリスト照合値で上書き
      });
      setPhotoPreview(castle.photo || "");
      setEditingId(castle.id);
    } else {
      setFormData({ ...emptyForm, recordType: recordTab });
      setPhotoPreview(""); setEditingId(null);
    }
    setPhotoError(""); setIsFormOpen(true);
  };

  const openWishForm = (w?: any) => {
    if (w) {
      // 編集時：リストと照合してmeijoを反映（リストが正、不一致なら「なし」）
      const meijoCategory: MeijoCategory = w.wishType !== "battlefield" ? detectMeijo(w.name) : "";
      setWishFormData({
        name: w.name, pref: w.pref||"", province: w.province||"",
        address: w.address||"", memo: w.memo||"",
        priority: w.priority||"中", wishType: w.wishType||"castle",
        meijoCategory,
      });
      setEditingWishId(w.id);
    } else {
      setWishFormData(emptyWishForm); setEditingWishId(null);
    }
    setIsWishFormOpen(true);
  };



  // ─── 行きたい城フォーム：住所から都道府県・旧国名を自動取得（REST API版） ──
  useEffect(() => {
    if (!wishFormData.address || wishFormData.address.length < 4) return;
    const timer = setTimeout(async () => {
      const result = await geocodeAddressForForm(wishFormData.address);
      if (!result?.pref) return;
      const province = getProvinceFromPref(result.pref, result.city);
      setWishFormData(f => ({
        ...f,
        pref: result.pref,
        province: f.province ? f.province : province,
      }));
    }, 800);
    return () => clearTimeout(timer);
  }, [wishFormData.address]);

  // 初回選択時のデフォルト方向：名城系はasc（該当が上）、それ以外はdesc
  const DEFAULT_DESC_KEYS = ["visitDate", "rating", "battleYear"];
  const toggleSort = (key: string) =>
    setSortConfig((p) => {
      if (p.key === key) {
        // 同じキーを再押し：反転
        return { key, direction: p.direction === "desc" ? "asc" : "desc" };
      }
      // 新しいキー：デフォルト方向を決定
      const direction = DEFAULT_DESC_KEYS.includes(key) ? "desc" : "asc";
      return { key, direction };
    });

  const tabLabel = recordTab === "castle" ? "城" : "古戦場";

  // ─── レンダリング ─────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#FDFCFB] text-stone-800 font-sans flex flex-col">

      {/* ── ヘッダー ── */}
      <header className="bg-white/95 border-b border-stone-200 sticky top-0 z-50 p-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CastleIcon />
            <h1 className="text-xl font-black tracking-tighter text-stone-900">攻城記録</h1>
            <div className="flex flex-col gap-0.5">
              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded text-[11px] font-black border border-amber-200 leading-tight">
                🏯 {castles.filter(c => (c.recordType || "castle") === "castle").length} 城
              </span>
              <span className="bg-stone-50 text-stone-500 px-2 py-0.5 rounded text-[11px] font-black border border-stone-200 leading-tight">
                ⚔️ {castles.filter(c => c.recordType === "battlefield").length} 古戦場
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {currentPage === "list" && (
              <>
                <button onClick={() => setShowSettings(true)} className="p-2 text-stone-400 hover:text-stone-800 transition-colors">
                  <Settings size={22} />
                </button>
                <button onClick={() => openForm()}
                  className="bg-[#B7410E] text-white px-5 py-2.5 rounded-full text-xs font-black flex items-center gap-1 shadow-md active:scale-95 transition-all hover:bg-[#9a3509]">
                  <Plus size={18} /> 追加
                </button>
              </>
            )}
            {currentPage === "wishlist" && (
              <button onClick={() => openWishForm()}
                className="bg-[#B7410E] text-white px-5 py-2.5 rounded-full text-xs font-black flex items-center gap-1 shadow-md active:scale-95 transition-all hover:bg-[#9a3509]">
                <Plus size={18} /> 追加
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── 訪問記録：検索バー固定エリア ── */}
      {currentPage === "list" && (
        <div className="bg-[#FDFCFB] border-b border-stone-100 sticky top-[73px] z-40 px-4 pt-3 pb-2 md:px-6">
          <div className="max-w-5xl mx-auto space-y-2">
            {/* 城 / 古戦場 タブ */}
            <div className="flex gap-2">
              {(["castle", "battlefield"] as RecordType[]).map((type) => (
                <button key={type} onClick={() => { setRecordTab(type); setSearchTerm(""); setSortConfig({ key: "visitDate", direction: "desc" }); }}
                  className={`px-5 py-1.5 rounded-full text-[11px] font-black border transition-all ${
                    recordTab === type
                      ? "bg-stone-800 text-white border-stone-800"
                      : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                  }`}>
                  {type === "castle" ? "🏯 城" : "⚔️ 古戦場"}
                </button>
              ))}
            </div>
            {/* 検索バー */}
            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-300 group-focus-within:text-stone-600 transition-colors" size={18} />
              <input ref={searchInputRef} type="text"
                placeholder={`${tabLabel}名、県名、旧国、住所、メモで検索...`}
                className="w-full py-3 pl-11 pr-10 bg-white border border-stone-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-amber-400/10 focus:border-amber-300 shadow-sm transition-all"
                value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              {searchTerm && (
                <button onClick={() => { setSearchTerm(""); searchInputRef.current?.focus(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 transition-colors">
                  <X size={16} />
                </button>
              )}
            </div>
            {/* ソートボタン */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(recordTab === "castle"
                ? [{ label: "訪問日順", key: "visitDate" }, { label: "都道府県順", key: "pref" }, { label: "評価順", key: "rating" }, { label: "100名城", key: "hyaku" }, { label: "続100名城", key: "zoku" }, { label: "現存天守", key: "genzon" }]
                : [{ label: "訪問日順", key: "visitDate" }, { label: "都道府県順", key: "pref" }, { label: "評価順", key: "rating" }, { label: "年順", key: "battleYear" }]
              ).map((item) => (
                <button key={item.key} onClick={() => toggleSort(item.key)}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11px] font-black border whitespace-nowrap transition-all ${
                    sortConfig.key === item.key
                      ? "bg-[#B7410E] text-white border-[#B7410E] shadow"
                      : "bg-white text-stone-500 border-stone-200 hover:border-stone-400"
                  }`}>
                  {item.label}
                  {sortConfig.key === item.key && (sortConfig.direction === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── メインコンテンツ ── */}
      <main className={`flex-1 overflow-y-auto ${currentPage === "map" ? "" : "max-w-5xl mx-auto w-full p-4 md:p-6"}`}>

        {/* ══ 訪問記録ページ ══ */}
        {currentPage === "list" && (
          <>
            {loading ? (
              <div className="flex flex-col items-center py-32 text-stone-300 animate-pulse">
                <Loader2 className="animate-spin mb-4" size={40} />
                <span className="text-xs font-black uppercase tracking-widest">Loading Records...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-28">
                {searchTerm && (
                  <div className="col-span-full text-[11px] text-stone-400 font-bold">
                    {processedData.length} 件見つかりました
                  </div>
                )}
                {processedData.map((castle) => (
                  <div key={castle.id}
                    id={`castle-card-${castle.id}`}
                    className={`bg-white border rounded-[28px] p-5 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group ${
                      highlightId === castle.id
                        ? "border-[#B7410E] ring-2 ring-[#B7410E]/30"
                        : "border-stone-200"
                    }`}
                    onAnimationEnd={() => { if (highlightId === castle.id) setHighlightId(null); }}
                  >
                    <div className="flex gap-3 mb-1">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap gap-1.5 mb-1.5">
                          <span className="text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                            {castle.pref || "未設定"}
                          </span>
                          {castle.province && (
                            <span className="text-[10px] font-black text-stone-600 bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-full">
                              {castle.province}
                            </span>
                          )}
                          {castle.meijoCategory === "100名城" && (
                            <span className="text-[10px] font-black text-amber-700 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">
                              100名城
                            </span>
                          )}
                          {castle.meijoCategory === "続100名城" && (
                            <span className="text-[10px] font-black text-stone-600 bg-stone-100 border border-stone-300 px-2.5 py-1 rounded-full">
                              続100名城
                            </span>
                          )}
                          {GENZON_TENSHU.has(castle.name) && (
                            <span className="text-[10px] font-black text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
                              現存天守
                            </span>
                          )}
                        </div>
                        <div className="mb-1"><Stars rating={castle.rating || 5} size={12} /></div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-lg font-black text-stone-900 leading-tight truncate">{castle.name}</h3>
                          <a href={`https://ja.wikipedia.org/wiki/${encodeURIComponent(castle.name)}`}
                            target="_blank" rel="noopener noreferrer"
                            className="text-stone-200 hover:text-stone-600 transition-colors shrink-0">
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      </div>
                      <div className="shrink-0 w-20 h-20">
                        {castle.photo ? (
                          <button onClick={() => setZoomedPhoto(castle.photo)}
                            className="w-full h-full rounded-lg overflow-hidden border border-stone-200 shadow-sm hover:shadow-md hover:scale-105 transition-all">
                            <img src={castle.photo} alt={castle.name} className="w-full h-full object-cover" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <p className="text-[11px] text-stone-400 font-medium mb-3 truncate h-[16px]">
                      {castle.aka ? `別名: ${castle.aka}` : ""}
                    </p>

                    <div className="space-y-1.5 text-[12px] text-stone-500">
                      <div className="flex items-center gap-2 font-bold text-stone-700 h-[18px]">
                        <Calendar size={12} className="text-amber-400 shrink-0" />
                        <span>
                          {castle.recordType === "battlefield" && castle.battleYear
                            ? `${castle.battleYear}年${castle.visitDate ? ` / 訪問: ${castle.visitDate}` : ""}`
                            : castle.visitDate || ""}
                        </span>
                      </div>
                      <div className="flex items-start gap-2 h-[18px]">
                        <MapPin size={12} className="text-stone-300 mt-0.5 shrink-0" />
                        <span className="line-clamp-1">{castle.address || ""}</span>
                      </div>
                      <div className="h-[44px] mt-1">
                        {castle.memo ? (
                          <div className="p-2.5 bg-amber-50/60 rounded-xl text-stone-600 line-clamp-2 italic text-[11px] border border-amber-100 h-full">
                            {castle.memo}
                          </div>
                        ) : <div className="h-full" />}
                      </div>
                    </div>

                    <div className="flex justify-end gap-1 mt-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setFocusCastleId(castle.id); setCurrentPage("map"); }}
                        className="p-1.5 bg-stone-50 text-stone-400 hover:text-amber-600 hover:bg-amber-50 rounded-full transition-all"
                        title="マップで表示">
                        <Map size={14} />
                      </button>
                      <button onClick={() => openForm(castle)}
                        className="p-1.5 bg-stone-50 text-stone-400 hover:text-stone-800 hover:bg-stone-100 rounded-full transition-all">
                        <Edit3 size={14} />
                      </button>
                      <button onClick={async () => {
                        if (window.confirm(`${castle.name}の記録を削除しますか？`))
                          await deleteDoc(doc(db, "artifacts", appId, "users", FIXED_USER_ID, "castles", castle.id));
                      }} className="p-1.5 bg-stone-50 text-stone-400 hover:text-rose-500 hover:bg-rose-50 rounded-full transition-all">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {currentPage === "prefecture" && <PrefecturePage castles={castles} onCastleSelect={(castle) => {
          setCurrentPage("list");
          setRecordTab(castle.recordType || "castle");
          setSearchTerm("");
          setHighlightId(castle.id);
          setTimeout(() => {
            const el = document.getElementById(`castle-card-${castle.id}`);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 300);
        }} />}
        {currentPage === "stats" && <StatsPage castles={castles} onNavigate={(sortKey) => {
          setCurrentPage("list");
          setRecordTab("castle");
          setSortConfig({ key: sortKey, direction: "asc" });
          // 遷移後にスクロールコンテナを先頭に戻す
          setTimeout(() => {
            const main = document.querySelector("main");
            if (main) main.scrollTo({ top: 0, behavior: "instant" });
          }, 0);
        }} />}
        {/* マップは常時レンダリング・display:noneを使わない（サイズ0になりグレーになるため） */}
        <div style={{
          position: currentPage === "map" ? "relative" : "fixed",
          visibility: currentPage === "map" ? "visible" : "hidden",
          pointerEvents: currentPage === "map" ? "auto" : "none",
          width: "100%", height: currentPage === "map" ? "auto" : "100vh",
          top: currentPage === "map" ? "auto" : "-9999px",
        }}>
          <MapPage castles={castles} wishes={wishes} onCastleSelect={(castle) => {
            setCurrentPage("list");
            setRecordTab(castle.recordType || "castle");
            setSearchTerm("");
            setHighlightId(castle.id);
            setTimeout(() => {
              const el = document.getElementById(`castle-card-${castle.id}`);
              if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 300);
          }} focusCastleId={focusCastleId} focusWishId={focusWishId}
          onFocusHandled={() => { setFocusCastleId(null); setFocusWishId(null); setFocusMeijo(null); }}
          isVisible={currentPage === "map"}
          osmCastles={osmCastles} meijoCoords={meijoCoords} focusMeijo={focusMeijo}
          onNearbyAddWish={handleNearbyAddWish} onNearbyVisited={handleNearbyVisited}
          onWishVisited={(w) => handleMoveToVisited(w, { stay: true })} />

        </div>
        {currentPage === "wishlist" && (
          <WishlistPage
            wishes={wishes}
            castles={castles}
            onEdit={openWishForm}
            onDelete={async (id, name) => {
              if (window.confirm(`「${name}」をリストから削除しますか？`))
                await deleteDoc(doc(db, "artifacts", appId, "users", FIXED_USER_ID, "wishes", id));
            }}
            onVisited={handleMoveToVisited}
            onMapFocus={(id) => { setFocusWishId(id); setCurrentPage("map"); }}
            onMeijoVisited={handleMeijoVisited}
            onMeijoMapFocus={(e) => { setFocusMeijo(e); setCurrentPage("map"); }}
          />
        )}
      </main>

      {/* ── ボトムナビゲーション ── */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 border-t border-stone-200 z-[2000] backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex">
          {[
            { page: "list" as PageType, label: "訪問記録", Icon: LayoutList },
            { page: "prefecture" as PageType, label: "都道府県", Icon: Flag },
            { page: "map" as PageType, label: "マップ", Icon: Map },
            { page: "stats" as PageType, label: "統計", Icon: BarChart2 },
            { page: "wishlist" as PageType, label: "行きたい", Icon: Heart },
          ].map(({ page, label, Icon }) => (
            <button key={page} onClick={() => setCurrentPage(page)}
              className={`flex-1 flex flex-col items-center py-3 gap-0.5 text-[10px] font-black transition-colors relative ${
                currentPage === page ? "text-[#B7410E]" : "text-stone-400 hover:text-stone-600"
              }`}>
              <Icon size={20} />
              {label}
              {page === "wishlist" && wishes.length > 0 && (
                <span className="absolute top-2 right-[calc(50%-14px)] bg-[#B7410E] text-white text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center">
                  {wishes.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* ── 写真拡大モーダル ── */}
      {zoomedPhoto && (
        <div className="fixed inset-0 bg-stone-900/80 z-[3000] flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setZoomedPhoto(null)}>
          <div className="relative max-w-lg w-full">
            <img src={zoomedPhoto} alt="写真" className="w-full rounded-2xl shadow-2xl object-contain max-h-[80vh]" />
            <button onClick={() => setZoomedPhoto(null)}
              className="absolute top-3 right-3 bg-white/90 rounded-full p-1.5 text-stone-600 hover:text-stone-900 shadow">
              <X size={18} />
            </button>
          </div>
        </div>
      )}

      {/* ── 設定モーダル ── */}
      {showSettings && (
        <div className="fixed inset-0 bg-stone-900/40 z-[110] flex items-center justify-center p-4 backdrop-blur-md">
          <div className="bg-white w-full max-w-sm rounded-[48px] shadow-2xl p-12 text-center">
            <h2 className="text-2xl font-black mb-10 text-stone-900">データ管理</h2>
            <div className="space-y-4">

              <button onClick={() => {
                const header = "都道府県,城名,別名,旧国,住所,訪問日,合戦年,評価,メモ,種別\n";
                const rows = castles.map((c) =>
                  `"${c.pref||""}","${c.name}","${c.aka||""}","${c.province||""}","${c.address||""}","${c.visitDate||""}","${c.battleYear||""}",${c.rating},"${c.memo||""}","${c.recordType||"castle"}"`
                ).join("\n");
                const blob = new Blob([new Uint8Array([0xef,0xbb,0xbf]), header+rows], { type: "text/csv;charset=utf-8;" });
                const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
                a.download = `城郭記録_${new Date().toISOString().split("T")[0]}.csv`; a.click();
              }} className="w-full flex items-center justify-between p-6 bg-stone-50 rounded-[24px] font-black text-sm hover:bg-stone-100 transition-all">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-white rounded-lg shadow-sm"><Download size={20} className="text-stone-800" /></div>
                  <div className="text-left">
                    <p className="text-stone-900">バックアップ保存</p>
                    <p className="text-[10px] text-stone-400 font-normal">現在のデータをCSV出力</p>
                  </div>
                </div>
                <ArrowDown size={16} className="text-stone-300" />
              </button>
              {/* 既存データ一括座標付与 */}
              <button onClick={async () => {
                const google = (window as any).google;
                if (!google?.maps) { alert("マップページを一度開いてから実行してください"); return; }
                // 診断：全件のlat/lng状況を確認
                const noCoord = castles.filter(c => !c.lat && !c.lng);
                const hasCoord = castles.filter(c => c.lat && c.lng);
                const manual = castles.filter(c => c.manualCoord);
                const targets = castles.filter(c => !c.manualCoord && (!c.lat || !c.lng));
                const diagMsg = `全${castles.length}件\n座標あり: ${hasCoord.length}件\n座標なし: ${noCoord.length}件\n手動設定: ${manual.length}件\n付与対象: ${targets.length}件\n\n続けますか？`;
                if (!window.confirm(diagMsg)) return;
                if (targets.length === 0) { alert("座標未設定のデータはありません"); return; }
                if (!window.confirm(`座標が未設定の ${targets.length} 件にGoogle座標を付与します。\n時間がかかる場合があります。実行しますか？`)) return;
                setShowSettings(false);
                const geocoder = new google.maps.Geocoder();
                const geocodeOne = (query: string, pref: string): Promise<{lat:number,lng:number}|null> =>
                  new Promise(resolve => {
                    geocoder.geocode({ address: query, region: "jp" }, (results: any, status: any) => {
                      if (status === "OK" && results?.[0]) {
                        const loc = results[0].geometry.location;
                        const lat = loc.lat(), lng = loc.lng();
                        if (isInJapan(lat, lng)) { // 都道府県境界チェック廃止（境界ギリギリを弾かないようisInJapanのみ）
                          resolve({ lat, lng });
                        } else { resolve(null); }
                      } else { resolve(null); }
                    });
                  });
                // まず1件テスト
                const testCastle = targets[0];
                const testQuery = (testCastle.pref && testCastle.address && !testCastle.address.startsWith(testCastle.pref))
                  ? testCastle.pref + testCastle.address : (testCastle.address || testCastle.pref + " " + testCastle.name);
                const testResult = await geocodeOne(testQuery, testCastle.pref || "");
                if (!testResult) {
                  alert(`APIテスト失敗\n城名: ${testCastle.name}\nクエリ: ${testQuery}\n\nGoogle Maps APIキーのGeocoding APIが有効か確認してください。\nGoogle Cloud Console → APIとサービス → 認証情報 → APIキーの制限を確認してください。`);
                  return;
                }
                // wishesも対象に含める
                const wishTargets = wishes.filter((w: any) => !w.lat || !w.lng);
                const allTargets = [
                  ...targets.map((t: any) => ({ ...t, _col: "castles" })),
                  ...wishTargets.map((w: any) => ({ ...w, _col: "wishes" })),
                ];
                let success = 0, fail = 0;
                for (const item of allTargets) {
                  const addr = item.address || "";
                  const pref = item.pref || "";
                  const name = item.name || "";
                  let coords: {lat:number,lng:number}|null = null;
                  if (addr) coords = await geocodeOne(pref && !addr.startsWith(pref) ? pref+addr : addr, pref);
                  if (!coords && pref) coords = await geocodeOne(`${pref} ${name}`, pref);
                  if (!coords) coords = await geocodeOne(name, pref);
                  const { _col, ...saveItem } = item;
                  const ref = doc(db, "artifacts", appId, "users", FIXED_USER_ID, _col, item.id);
                  if (coords) {
                    await setDoc(ref, { ...saveItem, lat: coords.lat, lng: coords.lng, updatedAt: new Date().toISOString() });
                    success++;
                  } else { fail++; }
                  await new Promise(r => setTimeout(r, 300));
                }
                alert(`座標付与完了\n成功: ${success} 件 / 失敗: ${fail} 件\n（訪問済み${targets.length}件 + 行きたい${wishTargets.length}件が対象）`);
              }} className="w-full flex items-center justify-between p-6 bg-stone-50 rounded-[24px] font-black text-sm hover:bg-stone-100 transition-all">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-white rounded-lg shadow-sm"><MapPin size={20} className="text-stone-800" /></div>
                  <div className="text-left">
                    <p className="text-stone-900">座標を一括付与</p>
                    <p className="text-[10px] text-stone-400 font-normal">未設定データにGoogle座標を付与</p>
                  </div>
                </div>
                <ArrowUp size={16} className="text-stone-300" />
              </button>
            </div>
            <button onClick={() => setShowSettings(false)}
              className="mt-12 text-stone-300 font-black text-[10px] uppercase tracking-widest hover:text-stone-800 transition-colors">
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* ── 訪問記録フォームモーダル ── */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-stone-900/60 z-[100] flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-t-[40px] md:rounded-[40px] shadow-2xl flex flex-col max-h-[94vh]">
            <div className="p-6 md:p-8 border-b border-stone-100 flex justify-between items-center">
              <h2 className="text-xl font-black text-stone-900">{editingId ? "記録を編集" : "新しい記録を登録"}</h2>
              <button type="button" onClick={() => setIsFormOpen(false)}
                className="p-2 text-stone-300 hover:text-stone-800 bg-stone-50 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 md:p-8 overflow-y-auto" style={{ paddingBottom: "80px" }}>
              <form onSubmit={handleSave} className="space-y-5">

                {/* 種別 */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">種別</label>
                  <div className="flex gap-2">
                    {([["castle","🏯 城"],["battlefield","⚔️ 古戦場"]] as [RecordType,string][]).map(([type, label]) => (
                      <button key={type} type="button" onClick={() => setFormData((f) => ({ ...f, recordType: type }))}
                        className={`flex-1 py-2.5 rounded-[14px] text-[11px] font-black border transition-all ${
                          formData.recordType === type
                            ? "bg-stone-800 text-white border-stone-800"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        }`}>{label}</button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="f-name" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">
                    {formData.recordType === "castle" ? "城郭名" : "古戦場名"}
                  </label>
                  <input id="f-name" name="name" required
                    placeholder={formData.recordType === "castle" ? "例: 姫路城" : "例: 関ヶ原"}
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent font-black text-stone-900 outline-none focus:bg-white focus:border-stone-200 transition-colors"
                    value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                </div>

                {/* 名城区分（城種別のみ表示） */}
                {formData.recordType === "castle" && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">名城区分</label>
                    <div className="flex gap-2">
                      {([["100名城","🏅"],["続100名城","🎖"],["","−"]] as [MeijoCategory,string][]).map(([cat, icon]) => (
                        <button key={cat} type="button"
                          onClick={() => setFormData(f => ({ ...f, meijoCategory: cat }))}
                          className={`flex-1 py-2.5 rounded-[14px] text-[11px] font-black border transition-all ${
                            formData.meijoCategory === cat
                              ? cat === "100名城" ? "bg-amber-500 text-white border-amber-500 shadow"
                              : cat === "続100名城" ? "bg-stone-500 text-white border-stone-500 shadow"
                              : "bg-stone-100 text-stone-600 border-stone-300 shadow"
                              : "bg-stone-50 text-stone-400 border-stone-200"
                          }`}>
                          {icon} {cat || "なし"}
                        </button>
                      ))}
                    </div>
                    {formData.meijoCategory && (
                      <p className="text-[10px] text-stone-400 ml-1">城名から自動検出されました。変更も可能です。</p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="f-aka" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">別名</label>
                    <input id="f-aka" name="aka" placeholder="例: 白鷺城"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={formData.aka} onChange={(e) => setFormData({ ...formData, aka: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="f-province" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">旧国名</label>
                    <input id="f-province" name="province" placeholder="例: 播磨"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={formData.province} onChange={(e) => setFormData({ ...formData, province: e.target.value })} />
                  </div>
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="f-date" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">訪問日</label>
                    <input id="f-date" name="visitDate" type="date"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={formData.visitDate} onChange={(e) => setFormData({ ...formData, visitDate: e.target.value })} />
                </div>

                {/* ② 古戦場のみ「年」フィールドを表示 */}
                {formData.recordType === "battlefield" && (
                  <div className="space-y-1.5">
                    <label htmlFor="f-battleYear" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">合戦年（西暦）</label>
                    <input id="f-battleYear" name="battleYear" type="number"
                      placeholder="例: 1600"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={formData.battleYear} onChange={(e) => setFormData({ ...formData, battleYear: e.target.value })} />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="f-address" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">所在地</label>
                  <input id="f-address" name="address" placeholder="住所を入力（都道府県は自動取得されます）"
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                    value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
                  {(formData.pref || formData.province) && (
                    <div className="flex items-center gap-3 ml-1">
                      {formData.pref && (
                        <p className="text-[10px] text-stone-400 flex items-center gap-1">
                          <span className="text-green-500">✓</span>
                          <span className="font-black text-stone-600">{formData.pref}</span>
                          <button type="button" onClick={() => setFormData(f => ({...f, pref: ""}))}
                            className="text-stone-300 hover:text-stone-500">✕</button>
                        </p>
                      )}
                      {formData.province && (
                        <p className="text-[10px] text-stone-400 flex items-center gap-1">
                          <span className="text-green-500">✓</span>
                          <span className="font-black text-stone-600">{formData.province}国</span>
                          <button type="button" onClick={() => setFormData(f => ({...f, province: ""}))}
                            className="text-stone-300 hover:text-stone-500">✕</button>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="f-memo" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">メモ・備考</label>
                  <textarea id="f-memo" name="memo" placeholder="感想やアクセスの注意点など…" rows={3}
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors resize-none"
                    value={formData.memo} onChange={(e) => setFormData({ ...formData, memo: e.target.value })} />
                </div>

                {/* 写真 */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">写真</label>
                  <div className="flex items-start gap-3">
                    <div className="w-20 h-20 rounded-lg border border-stone-200 overflow-hidden bg-stone-50 flex items-center justify-center shrink-0">
                      {photoLoading ? <Loader2 size={20} className="animate-spin text-stone-300" />
                        : photoPreview ? <img src={photoPreview} alt="プレビュー" className="w-full h-full object-cover" />
                        : <Camera size={24} className="text-stone-300" />}
                    </div>
                    <div className="flex-1 space-y-2">
                      <button type="button" onClick={() => photoInputRef.current?.click()}
                        className="w-full py-2.5 px-4 bg-stone-50 border border-stone-200 rounded-[14px] text-[11px] font-black text-stone-600 hover:bg-stone-100 transition-colors flex items-center justify-center gap-2">
                        <Camera size={14} />{photoPreview ? "写真を変更" : "写真を選択"}
                      </button>
                      {photoPreview && (
                        <button type="button" onClick={() => { setPhotoPreview(""); setFormData((f) => ({ ...f, photo: "" })); setPhotoError(""); }}
                          className="w-full py-2 px-4 bg-rose-50 border border-rose-100 rounded-[14px] text-[11px] font-black text-rose-400 hover:bg-rose-100 transition-colors flex items-center justify-center gap-2">
                          <XCircle size={13} /> 写真を削除
                        </button>
                      )}
                      <p className="text-[10px] text-stone-400 ml-1">自動圧縮・上限 50KB</p>
                      {photoError && <p className="text-[10px] text-rose-500 bg-rose-50 rounded-lg px-2 py-1.5 border border-rose-100">{photoError}</p>}
                    </div>
                  </div>
                  <input type="file" accept="image/*" ref={photoInputRef} onChange={handlePhotoSelect} className="hidden" />
                </div>

                {/* 満足度 */}
                <div className="space-y-1.5 text-center">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em]">満足度</label>
                  <div className="flex justify-center gap-2">
                    {[1,2,3,4,5].map((n) => (
                      <button key={n} type="button" onClick={() => setFormData({ ...formData, rating: n })}
                        className={`text-3xl transition-transform active:scale-90 ${formData.rating >= n ? "text-amber-400" : "text-stone-200"}`}>★</button>
                    ))}
                  </div>
                </div>

                <button type="submit" disabled={isSaving}
                  className="w-full bg-[#B7410E] text-white py-4 rounded-[24px] font-black shadow-xl hover:bg-[#9a3509] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {isSaving && <Loader2 size={16} className="animate-spin" />}
                  {isSaving ? "座標を取得中..." : "記録を保存"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── ウィッシュリストフォームモーダル ── */}
      {isWishFormOpen && (
        <div className="fixed inset-0 bg-stone-900/60 z-[100] flex items-end md:items-center justify-center p-0 md:p-4 backdrop-blur-md">
          <div className="bg-white w-full max-w-xl rounded-t-[40px] md:rounded-[40px] shadow-2xl flex flex-col max-h-[94vh]">
            <div className="p-6 md:p-8 border-b border-stone-100 flex justify-between items-center">
              <h2 className="text-xl font-black text-stone-900">{editingWishId ? "リストを編集" : "行きたい場所を追加"}</h2>
              <button type="button" onClick={() => setIsWishFormOpen(false)}
                className="p-2 text-stone-300 hover:text-stone-800 bg-stone-50 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 md:p-8 overflow-y-auto" style={{ paddingBottom: "80px" }}>
              <form onSubmit={handleWishSave} className="space-y-5">

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">種別</label>
                  <div className="flex gap-2">
                    {([["castle","🏯 城"],["battlefield","⚔️ 古戦場"]] as [RecordType,string][]).map(([type, label]) => (
                      <button key={type} type="button" onClick={() => setWishFormData((f) => ({ ...f, wishType: type }))}
                        className={`flex-1 py-2.5 rounded-[14px] text-[11px] font-black border transition-all ${
                          wishFormData.wishType === type
                            ? "bg-stone-800 text-white border-stone-800"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        }`}>{label}</button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="w-name" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">名称</label>
                  <input id="w-name" name="name" required placeholder="例: 松本城"
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent font-black text-stone-900 outline-none focus:bg-white focus:border-stone-200 transition-colors"
                    value={wishFormData.name} onChange={(e) => setWishFormData({ ...wishFormData, name: e.target.value })} />
                </div>

                {/* 名城区分（城種別のみ表示） */}
                {wishFormData.wishType === "castle" && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">名城区分</label>
                    <div className="flex gap-2">
                      {([["100名城","🏅"],["続100名城","🎖"],["","−"]] as [MeijoCategory,string][]).map(([cat, icon]) => (
                        <button key={cat} type="button"
                          onClick={() => setWishFormData(f => ({ ...f, meijoCategory: cat }))}
                          className={`flex-1 py-2.5 rounded-[14px] text-[11px] font-black border transition-all ${
                            wishFormData.meijoCategory === cat
                              ? cat === "100名城" ? "bg-amber-500 text-white border-amber-500 shadow"
                              : cat === "続100名城" ? "bg-stone-500 text-white border-stone-500 shadow"
                              : "bg-stone-100 text-stone-600 border-stone-300 shadow"
                              : "bg-stone-50 text-stone-400 border-stone-200"
                          }`}>
                          {icon} {cat || "なし"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 住所（都道府県・旧国名を自動取得） */}
                <div className="space-y-1.5">
                  <label htmlFor="w-address" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">住所</label>
                  <input id="w-address" name="address" placeholder="住所を入力（都道府県・旧国名は自動取得）"
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                    value={wishFormData.address} onChange={(e) => setWishFormData({ ...wishFormData, address: e.target.value })} />
                  {(wishFormData.pref || wishFormData.province) && (
                    <div className="flex items-center gap-3 ml-1">
                      {wishFormData.pref && (
                        <p className="text-[10px] text-stone-400 flex items-center gap-1">
                          <span className="text-green-500">✓</span>
                          <span className="font-black text-stone-600">{wishFormData.pref}</span>
                          <button type="button" onClick={() => setWishFormData(f => ({...f, pref: ""}))}
                            className="text-stone-300 hover:text-stone-500">✕</button>
                        </p>
                      )}
                      {wishFormData.province && (
                        <p className="text-[10px] text-stone-400 flex items-center gap-1">
                          <span className="text-green-500">✓</span>
                          <span className="font-black text-stone-600">{wishFormData.province}国</span>
                          <button type="button" onClick={() => setWishFormData(f => ({...f, province: ""}))}
                            className="text-stone-300 hover:text-stone-500">✕</button>
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {/* 都道府県・旧国名（手動入力用） */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="w-pref" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">都道府県</label>
                    <input id="w-pref" name="pref" placeholder="例: 長野県"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={wishFormData.pref} onChange={(e) => setWishFormData({ ...wishFormData, pref: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="w-province" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">旧国名</label>
                    <input id="w-province" name="province" placeholder="例: 信濃"
                      className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors"
                      value={wishFormData.province} onChange={(e) => setWishFormData({ ...wishFormData, province: e.target.value })} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">優先度</label>
                  <div className="flex gap-2">
                    {(["高","中","低"] as WishPriority[]).map((p) => (
                      <button key={p} type="button" onClick={() => setWishFormData((f) => ({ ...f, priority: p }))}
                        className={`flex-1 py-2.5 rounded-[14px] text-[11px] font-black border transition-all ${
                          wishFormData.priority === p ? `${PRIORITY_STYLE[p]} shadow` : "bg-stone-50 text-stone-400 border-stone-200"
                        }`}>{p}</button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="w-memo" className="text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] ml-1">メモ</label>
                  <textarea id="w-memo" name="memo" placeholder="行きたい理由など…" rows={3}
                    className="w-full p-4 bg-stone-50 rounded-[18px] border border-transparent outline-none text-sm focus:bg-white focus:border-stone-200 transition-colors resize-none"
                    value={wishFormData.memo} onChange={(e) => setWishFormData({ ...wishFormData, memo: e.target.value })} />
                </div>

                <button type="submit" disabled={isSaving}
                  className="w-full bg-[#B7410E] text-white py-4 rounded-[24px] font-black shadow-xl hover:bg-[#9a3509] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {isSaving && <Loader2 size={16} className="animate-spin" />}
                  リストに保存
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
