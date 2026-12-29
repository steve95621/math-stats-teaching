// 國二數學「統計」全系列手繪教學動畫分鏡與逐字稿
window.EPISODES = [
  {
    id: "ep1",
    title: "第一集：次數分配表與直方圖",
    subtitle: "資料分組、含下限不含上限、緊密相連的長條",
    durationLabel: "約 75 秒",
    scenes: [
      {
        id: "ep1_s1",
        title: "為什麼要分組？",
        duration: 14,
        narration: "哈囉同學！看到黑板上這三十個數學段考分數，是不是覺得眼花撩亂？資料一多的時候，我們沒辦法一眼看出大家考得怎麼樣，所以第一步，就是要把它們分組整理！",
        visual: {
          type: "raw_scores",
          scores: [52, 68, 74, 83, 91, 60, 77, 85, 58, 72, 64, 79, 88, 95, 71, 66, 75, 81, 55, 69, 73, 84, 76, 62, 70, 80, 92, 67, 78, 86],
          highlight: "資料太多太散亂 → 需要分組整理"
        }
      },
      {
        id: "ep1_s2",
        title: "關鍵規則：含下限、不含上限",
        duration: 18,
        narration: "分組的時候，我們常以十分當作一個組距，像是五十到六十分、六十到七十分。但是注意喔！剛好考六十分的同學要放哪一組？國中數學的規則是含下限、不含上限，所以六十分要算在六十到七十這一組喔！",
        visual: {
          type: "boundary_rule",
          groups: [
            { label: "50 ~ 60 分", rule: "50 ≤ x < 60", count: 3 },
            { label: "60 ~ 70 分", rule: "60 ≤ x < 70", count: 7, focus: true },
            { label: "70 ~ 80 分", rule: "70 ≤ x < 80", count: 10 },
            { label: "80 ~ 90 分", rule: "80 ≤ x < 90", count: 7 },
            { label: "90 ~ 100 分", rule: "90 ≤ x ≤ 100", count: 3 }
          ],
          note: "60 分歸在「60 ~ 70」這一組！"
        }
      },
      {
        id: "ep1_s3",
        title: "畫出次數分配直方圖",
        duration: 20,
        narration: "整理好次數分配表後，就可以畫成直方圖啦！橫軸寫上分數區間，縱軸代表人數。跟小學學的長條圖最大的不同是，因為分數是連續的，所以直方圖的長條必須緊密相連，中間不能有空隙！",
        visual: {
          type: "histogram",
          bars: [
            { label: "50-60", value: 3, color: "#93c5fd" },
            { label: "60-70", value: 7, color: "#60a5fa" },
            { label: "70-80", value: 10, color: "#3b82f6" },
            { label: "80-90", value: 7, color: "#60a5fa" },
            { label: "90-100", value: 3, color: "#93c5fd" }
          ],
          callout: "連續資料 → 長條緊密相連、沒有空隙！"
        }
      },
      {
        id: "ep1_s4",
        title: "重點小結",
        duration: 13,
        narration: "一眼看過去，七十到八十分這組最高，有十個人！記得口訣：組距先看清，含下不含上，直方圖緊緊靠在一起不分離！",
        visual: {
          type: "summary_card",
          bullets: [
            "1. 組距：每組範圍大小（本例為 10 分）",
            "2. 界線原則：含下限、不含上限（最後一組含 100）",
            "3. 直方圖特性：長條緊密相連無空隙"
          ]
        }
      }
    ]
  },
  {
    id: "ep2",
    title: "第二集：次數分配折線圖",
    subtitle: "組中點定位、折線連線與頭尾延伸歸零",
    durationLabel: "約 65 秒",
    scenes: [
      {
        id: "ep2_s1",
        title: "找到每一組的組中點",
        duration: 16,
        narration: "畫完直方圖之後，如果我們想更清楚看出分數分布的起伏趨勢，就要派出次數分配折線圖！首先，我們要找到每一個長條頂端正中間的點，叫做組中點，也就是下限加上限除以二。",
        visual: {
          type: "histogram_midpoints",
          bars: [
            { label: "50-60", mid: 55, value: 3 },
            { label: "60-70", mid: 65, value: 7 },
            { label: "70-80", mid: 75, value: 10 },
            { label: "80-90", mid: 85, value: 7 },
            { label: "90-100", mid: 95, value: 3 }
          ],
          formula: "組中點 = (下限 + 上限) ÷ 2"
        }
      },
      {
        id: "ep2_s2",
        title: "連點成線，頭尾延伸",
        duration: 20,
        narration: "接著用直線把這幾個組中點依序連起來。別忘了最後一個小細節！為了讓折線圖跟直方圖的面積一致，我們會在頭尾各多延伸一組、次數為零的點，也就是四十五和一百零五，讓折線漂亮地落在橫軸上！",
        visual: {
          type: "frequency_polygon",
          bars: [
            { label: "50-60", mid: 55, value: 3 },
            { label: "60-70", mid: 65, value: 7 },
            { label: "70-80", mid: 75, value: 10 },
            { label: "80-90", mid: 85, value: 7 },
            { label: "90-100", mid: 95, value: 3 }
          ],
          tails: [
            { mid: 45, value: 0 },
            { mid: 105, value: 0 }
          ]
        }
      },
      {
        id: "ep2_s3",
        title: "折線圖的判讀重點",
        duration: 14,
        narration: "折線圖常會直接疊在直方圖上面，或是單獨呈現。只要看折線往上衝還是往下掉，就能馬上知道人數在哪一個分數區間最集中、變化最快喔！",
        visual: {
          type: "summary_card",
          bullets: [
            "1. 點的位置：落在每一組的「組中點」",
            "2. 頭尾延伸：左右各延伸一組（次數 = 0）落地",
            "3. 判讀用途：觀察資料上升與下降的趨勢"
          ]
        }
      }
    ]
  },
  {
    id: "ep3",
    title: "第三集：相對次數與累積次數折線圖",
    subtitle: "百分比轉換、逐組累加與 S 型曲線",
    durationLabel: "約 75 秒",
    scenes: [
      {
        id: "ep3_s1",
        title: "為什麼需要相對次數？",
        duration: 16,
        narration: "如果甲班有三十人、乙班有五十人，直接比誰考八十分以上的人數多，好像不太公平對吧？這時候就要把次數除以總人數，換成百分比，也就是相對次數，這樣不同人數的班級就能公平比較了！",
        visual: {
          type: "relative_table",
          rows: [
            { range: "50-60", count: 3, rel: "10%" },
            { range: "60-70", count: 7, rel: "23.3%" },
            { range: "70-80", count: 10, rel: "33.3%" },
            { range: "80-90", count: 7, rel: "23.3%" },
            { range: "90-100", count: 3, rel: "10%" }
          ],
          formula: "相對次數 = (該組次數 ÷ 總次數) × 100%"
        }
      },
      {
        id: "ep3_s2",
        title: "累積次數：一路往上加",
        duration: 20,
        narration: "接下來看累積次數折線圖！什麼是累積？就是從最低分那一組開始，把人數一組一組往上疊加。五十到六十分累積百分之十，加上六十到七十分就變百分之三十三點三，一路加到一百分剛好是百分之一百！",
        visual: {
          type: "cumulative_polygon",
          points: [
            { x: 50, y: 0 },
            { x: 60, y: 10 },
            { x: 70, y: 33.3 },
            { x: 80, y: 66.7 },
            { x: 90, y: 90 },
            { x: 100, y: 100 }
          ]
        }
      },
      {
        id: "ep3_s3",
        title: "看圖小心機：終點落在上限",
        duration: 16,
        narration: "考試最常考的陷阱來了！累積折線圖的點，不是畫在組中點，而是畫在每一組的上限！例如八十分對應到百分之六十六點七，就代表未滿八十分的人佔了全班約三分之二，而且線條絕對不會往下掉喔！",
        visual: {
          type: "summary_card",
          bullets: [
            "1. 相對次數總和 = 100%（用來跨班比較）",
            "2. 累積折線圖的點畫在「各組上限」（非組中點）",
            "3. 曲線只會持平或上升（呈 S 型），最後到達 100%"
          ]
        }
      }
    ]
  },
  {
    id: "ep4",
    title: "第四集：平均數、中位數與眾數",
    subtitle: "三種集中趨勢統計量與極端值的影響",
    durationLabel: "約 80 秒",
    scenes: [
      {
        id: "ep4_s1",
        title: "三兄弟登場：平均、中位、眾數",
        duration: 16,
        narration: "最後一集，我們來認識統計裡的三大主角：算術平均數、中位數跟眾數。它們都在幫我們找出一組資料的代表值是誰，但各自有不同的個性喔！",
        visual: {
          type: "three_metrics",
          items: [
            { name: "算術平均數", desc: "全部加起來 ÷ 總個數", icon: "⚖️" },
            { name: "中位數", desc: "由小到大排好，正中間的數", icon: "🎯" },
            { name: "眾數", desc: "出現次數最多的數", icon: "👑" }
          ]
        }
      },
      {
        id: "ep4_s2",
        title: "極端值大魔王來了！",
        duration: 20,
        narration: "假設五位同學的零用錢分別是兩百、兩百五、三百、三百五，還有一位土豪同學帶了五千元！你看看，平均數立刻被拉高到一千兩百二十元，完全不能代表大家；但中位數還是三百元，眾數也不受極端值影響喔！",
        visual: {
          type: "outlier_demo",
          values: [200, 250, 300, 350, 5000],
          mean: 1220,
          median: 300
        }
      },
      {
        id: "ep4_s3",
        title: "分組資料怎麼算平均與中位數？",
        duration: 18,
        narration: "如果題目只給次數分配表，看不到原始分數怎麼辦？這時就用每一組的組中點代表該組分數，乘以次數加總再除以總人數，算出近似平均數；而三十個人的中位數，就是第十五位和第十六位分數的平均，找他們落在哪一組就對了！",
        visual: {
          type: "summary_card",
          bullets: [
            "1. 平均數：容易受極端值影響（分組時用組中點估算）",
            "2. 中位數：先排序！偶數筆資料取中間兩數平均",
            "3. 眾數：次數最多者（可能不只一個，也可能沒有）"
          ]
        }
      }
    ]
  }
];
