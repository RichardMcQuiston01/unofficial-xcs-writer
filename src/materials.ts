/**
 * A catalog of real xTool Studio material identities, for
 * `XCSGenerator.setMaterial()` -- the material counterpart to
 * `src/machines.ts`, and built the same way: every entry is read from
 * a real export in `xs_samples/` (`Material_*.xs`, one per material,
 * all saved from xTool Studio v1.11.9 on a P2S), never guessed.
 *
 * A canvas's material lives in two places in `devices/device-<id>.json`
 * (`.xs` only):
 *
 * - `processing[canvasId].modes.LASER_PLANE.data`: `material` (xTool's
 *   numeric id; `0` means none selected) and `thickness` (mm).
 * - `customProjectData.materialNameMap[canvasId]`: `{ id, name,
 *   thickness? }`, where `name` maps a locale code to the display name.
 *   `thickness` is present for some materials and absent for others
 *   (see `nameMapThickness`); what decides that is unknown.
 *
 * Ids look machine-independent: `1/8"(3mm) Black Acrylic` is `970`
 * both in `xs_samples/Material_3mm_Black_Acrylic.xs` (P2S) and in
 * `xcs_samples/Shapes.xcs` (F2 Ultra UV). That is one data point, and
 * whether a given material is *offered* on a given machine is a
 * separate question this catalog can't answer.
 *
 * Real exports also record the material's recommended settings as
 * `patches` on each processing profile (`source: "material"`, a
 * `paramSchemeId`, and `overrides` holding power/speed/etc.), plus
 * material-specific `precautionCodes` and purifier values in `data`.
 * None of that is reproduced: recommended settings differ per
 * material, per processing type and presumably per machine, and a
 * generated file's power/speed come from the caller's own
 * `processing` option instead. Selecting a material here therefore
 * labels the canvas; it does not apply xTool's recommended settings.
 *
 * Two more ids are known from `xcs_samples/` screenshots but have no
 * `.xs` export to read the full name map from, so they are not
 * listed: `1` (1/8"(3mm) Basswood Plywood) and `1423` (1/8"(3mm) MDF
 * Board). Pass them as a `MaterialProfile` if needed.
 */

export interface MaterialProfile {
  /** xTool Studio's English display name -- also this catalog's key. */
  name: string;
  /** xTool's numeric material id. */
  id: number;
  /** Display name per locale code (`en`, `de`, `ja`, ...), as stored in `materialNameMap`. */
  names: Record<string, string>;
  /** Thickness in mm the source export was saved with; the default for `setMaterial()`. */
  thickness: number;
  /** `materialNameMap`'s own `thickness`, for the materials whose export has one. */
  nameMapThickness?: number;
}

/** Known materials, keyed by `name`. Each is verified from the `xs_samples/` file named beside it. */
export const XTOOL_MATERIALS: Record<string, MaterialProfile> = {
  // Material_3mm_Birch_Plywood.xs
  '1/8"(3mm) Birch Plywood': {
    name: '1/8"(3mm) Birch Plywood',
    id: 1137,
    names: {
      cs: '3mm březová překližka',
      de: '3mm Birken-Sperrholz',
      en: '1/8"(3mm) Birch Plywood',
      es: 'Contrachapado de abeto de 3mm',
      fr: '3mm Birkenspeicherbois',
      id: 'Kayu lapis birch 1/8" (3 mm)',
      it: 'Plywood di betulla da 3mm',
      ja: '3mmバーチ合板',
      ko: '3mm 자작나무 합판',
      pl: 'Sklejka brzozowa 3mm',
      ru: 'Березовая фанера 3мм',
      sl: '3mm breza vezanega lesa',
      uk: 'Березова фанера 3мм',
      vi: 'Ván ép birch 1/8" (3 mm)',
      zh: '3mm桦木胶合板',
      'zh-hant': '3mm桦木胶合板',
    },
    thickness: 3,
    nameMapThickness: 3,
  },
  // Material_3mm_Black_Acrylic.xs
  '1/8"(3mm) Black Acrylic': {
    name: '1/8"(3mm) Black Acrylic',
    id: 970,
    names: {
      cs: 'Černý akryl 1/8" (3mm)',
      de: '3mm schwarzes Acryl',
      en: '1/8"(3mm) Black Acrylic',
      es: 'Acrílico negro de 1/8" (3mm)',
      fr: '3mm schwarzes Acrylique',
      id: 'Akrilik Hitam 1/8" (3 mm)',
      it: 'Acrilico nero da 1/8" (3mm)',
      ja: '1/8" (3mm) ブラックアクリル',
      ko: '1/8" (3mm) 검정 아크릴',
      pl: 'Czarny akryl 1/8" (3mm)',
      ru: 'Черный акрил 1/8" (3mm)',
      sl: 'Črn akril 1/8" (3mm)',
      uk: 'Чорний акрил 1/8" (3mm)',
      vi: 'Acrylic đen 1/8" (3 mm)',
      zh: '3mm黑色亚克力',
      'zh-hant': '3mm黑色亞克力',
    },
    thickness: 3,
    nameMapThickness: 3,
  },
  // Material_1mm_Black_PU_Leather.xs
  'Black PU Leather': {
    name: 'Black PU Leather',
    id: 1098,
    names: {
      cs: 'Černá PU kůže',
      de: 'Schwarzes PU Leder',
      en: 'Black PU Leather',
      es: 'Cuero PU negro',
      fr: 'cuir PU Schwarzes',
      id: 'Kulit PU hitam',
      it: 'Pelle PU nera',
      ja: '黒のPUレザー',
      ko: '검정 PU 가죽',
      pl: 'Czarna skóra PU',
      ru: 'Черная PU кожа',
      sl: 'Črno PU usnje',
      uk: 'Чорна PU шкіра',
      vi: 'Da PU màu đen',
      zh: '黑色PU皮革',
      'zh-hant': '黑色PU皮革',
    },
    thickness: 1,
  },
  // Material_2.3mm_Black_Sillicone.xs
  'Black Silicone': {
    name: 'Black Silicone',
    id: 861,
    names: {
      cs: 'Černý silikon',
      de: 'schwarzes Silikon',
      en: 'Black Silicone',
      es: 'Silicona Negra',
      fr: 'Silicone noir',
      id: 'Silikon hitam',
      it: 'Silicone Nero',
      ja: '黒いシリコン',
      ko: '검은 실리콘',
      pl: 'Czarny silikon',
      ru: 'Черный силикон',
      sl: 'Črni silikon',
      uk: 'Чорний силікон',
      vi: 'Silicone đen',
      zh: '黑色硅胶',
      'zh-hant': '黑色矽膠',
    },
    thickness: 2.3,
  },
  // Material_5mm_Blue_Denim.xs
  'Blue Denim': {
    name: 'Blue Denim',
    id: 1794,
    names: {
      cs: 'Modrý denim',
      de: 'Dunkelblauer Cowboy',
      en: 'Blue Denim',
      es: 'Denim Azul',
      fr: 'Cowboy Dunkelblauer',
      id: 'Denim biru',
      it: 'Denim Blu',
      ja: '青いデニム',
      ko: '파란 데님',
      pl: 'Niebieski dżins',
      ru: 'Синий деним',
      sl: 'Modri denim',
      uk: 'Синій денім',
      vi: 'Denim xanh',
      zh: '深蓝色牛仔布',
      'zh-hant': '深藍色牛仔布',
    },
    thickness: 5,
  },
  // Material_4mm_Clear_Soda_Lime_Glass.xs
  'Clear Soda-Lime Glass': {
    name: 'Clear Soda-Lime Glass',
    id: 2514,
    names: {
      cs: 'Průhledné sodno-vápenaté sklo',
      de: 'Klares Glas',
      en: 'Clear Soda-Lime Glass',
      es: 'Vidrio de sodalima claro',
      fr: 'du verre Klares',
      id: 'Kaca bening soda-kapur',
      it: 'Vetro sodocanico chiaro',
      ja: 'クリアソーダライムガラス',
      ko: '투명 소다 석회 유리',
      pl: 'Przezroczyste szkło sodowo-wapniowe',
      ru: 'Прозрачное натриево-известковое стекло',
      sl: 'Prozorno soda-lime steklo',
      uk: 'Прозоре натрієво-вапнякове скло',
      vi: 'Kính trong soda-vôi',
      zh: '透明钠钙玻璃',
      'zh-hant': '透明鈉鈣玻璃',
    },
    thickness: 4,
    nameMapThickness: 4,
  },
  // Material_3mm_Clear_Transparent_Acrylic.xs
  '1/8"(3mm) Clear Transparent Acrylic': {
    name: '1/8"(3mm) Clear Transparent Acrylic',
    id: 886,
    names: {
      cs: 'Průhledný akryl 1/8" (3mm)',
      de: '3mm Transparentes Acryl',
      en: '1/8"(3mm) Clear Transparent Acrylic',
      es: 'Acrílico transparente claro de 1/8" (3mm)',
      fr: '3mm Acrylique transparent',
      id: 'Akrilik transparan bening 1/8" (3 mm)',
      it: 'Acrilico trasparente chiaro da 1/8" (3mm)',
      ja: '1/8" (3mm) 透明アクリル',
      ko: '1/8" (3mm) 투명 아크릴',
      pl: 'Przezroczysty akryl 1/8" (3mm)',
      ru: 'Прозрачный акрил 1/8" (3mm)',
      sl: 'Prozoren akril 1/8" (3mm)',
      uk: 'Прозорий акрил 1/8" (3mm)',
      vi: 'Acrylic trong suốt 1/8" (3 mm)',
      zh: '3mm透明亚克力',
      'zh-hant': '3mm透明亞克力',
    },
    thickness: 3,
    nameMapThickness: 3,
  },
  // Material_2.3mm_Gray_Laser_Engraving_Rubber_Sheet.xs
  'Grey Laser Engraving Rubber Sheet': {
    name: 'Grey Laser Engraving Rubber Sheet',
    id: 2038,
    names: {
      cs: 'Šedý gumový list pro laserové gravírování',
      de: 'Graue Gummimatte',
      en: 'Grey Laser Engraving Rubber Sheet',
      es: 'Hoja de goma para grabado láser gris',
      fr: 'Gravure laser grise feuille en caoutchouc',
      id: 'Lembar karet abu-abu untuk ukiran laser',
      it: 'Foglio di gomma per incisione laser grigio',
      ja: 'グレーのレーザー彫刻用ゴムシート',
      ko: '회색 레이저 각인 고무 시트',
      pl: 'Szara gumowa arkusz do grawerowania laserowego',
      ru: 'Серая резиновая пластина для лазерной гравировки',
      sl: 'Siva gumijasta plošča za lasersko graviranje',
      uk: 'Сіра гумова пластина для лазерного гравіювання',
      vi: 'Tấm cao su màu xám dùng cho khắc laser',
      zh: '灰色橡胶垫',
      'zh-hant': '灰色橡胶垫',
    },
    thickness: 2.3,
    nameMapThickness: 2.3,
  },
  // Material_1mm_Red_Cardstock_9oz.xs
  'Red Cardstock-9oz(300g)': {
    name: 'Red Cardstock-9oz(300g)',
    id: 2060,
    names: {
      cs: 'Červený karton-9oz(300g)',
      de: '300g dunkelrotes Kartenpapier',
      en: 'Red Cardstock-9oz(300g)',
      es: 'Cartulina Roja-9oz(300g)',
      fr: '300g Papier de carte noir',
      id: 'Karton Merah - 9oz (300g)',
      it: 'Cartoncino Rosso-9oz(300g)',
      ja: '赤いカートン-9oz(300g)',
      ko: '빨간 카드지-9oz(300g)',
      pl: 'Czerwony karton-9oz(300g)',
      ru: 'Красный картон-9oz(300g)',
      sl: 'Rdeči karton-9oz(300g)',
      uk: 'Червоний картон-9oz(300g)',
      vi: 'Giấy bìa đỏ - 9oz (300g)',
      zh: '300g深红色卡纸',
      'zh-hant': '300g深紅色卡紙',
    },
    thickness: 1,
  },
  // Material_Silver_Anodized_Aluminum.xs
  'Silver Anodized Aluminum': {
    name: 'Silver Anodized Aluminum',
    id: 4010,
    names: {
      cs: 'Stříbrný eloxovaný hliník',
      de: 'Silber eloxiertes Aluminium',
      en: 'Silver Anodized Aluminum',
      es: 'Aluminio anodizado plateado',
      fr: 'Aluminium anodisé argenté',
      id: 'Aluminium anodized perak',
      it: 'Alluminio anodizzato argento',
      ja: 'シルバーアルマイトアルミニウム',
      ko: '실버 아노다이징 알루미늄',
      nl: 'Zilver geanodiseerd aluminium',
      pl: 'Srebrne anodowane aluminium',
      ru: 'Серебристый анодированный алюминий',
      sl: 'Srebrni eloksirani aluminij',
      uk: 'Сріблястий анодований алюміній',
      vi: 'Nhôm anod màu bạc',
      zh: '银色阳极氧化铝',
      'zh-hant': '銀色陽極氧化鋁',
    },
    thickness: 1,
    nameMapThickness: 1,
  },
  // Material_5mm_Square_Rock_Coaster.xs
  'Square Rock Coaster': {
    name: 'Square Rock Coaster',
    id: 164,
    names: {
      cs: 'Čtvercový kamenný podtácek',
      de: 'Square Rock Coaster',
      en: 'Square Rock Coaster',
      es: 'Posavasos de roca cuadrada',
      fr: 'Square Rock Coaster',
      id: 'Tatakan batu persegi',
      it: 'Sottobicchiere in pietra quadrata',
      ja: '四角い岩のコースター',
      ko: '사각형 바위 컵받침',
      pl: 'Kwadratowy kamienny podkład',
      ru: 'Квадратная каменная подставка',
      sl: 'Kvadratni kamniti podstavek',
      uk: 'Квадратна кам\'яна підставка',
      vi: 'Lót ly đá vuông',
      zh: '方形岩石杯垫',
      'zh-hant': '方形岩石杯垫',
    },
    thickness: 5,
    nameMapThickness: 5,
  },
};
