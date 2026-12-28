import { LOCALE } from "../i18n";
import type { ShelterPet } from "../types";
import { breedById, breedLabel } from "./breeds";

interface PetLocale {
  name: string;
  city: string;
  shelter: string;
  story: string;
}

const PET_ZH: Record<string, PetLocale> = {
  kopi: { name: "咖啡", city: "八打靈再也", shelter: "八打靈再也社區救援", story: "咖啡在磁磚犬舍裡等過兩個雨季。對陌生人害羞，熟悉後會把整片胸口靠過來。米克斯、中等活力，最喜歡傍晚慢慢散步。" },
  mochi: { name: "麻糬", city: "喬治市", shelter: "檳島收容所", story: "麻糬是杏色小貴賓，跟志工烘焙師學會坐下等待。活潑、聰明、親人，會叼玩具過來，再捲成一顆小點心。" },
  bao: { name: "包", city: "怡保", shelter: "近打谷高齡犬園", story: "包是高齡西施，左眼有些霧，心卻很穩。他愛在光斑裡午睡，只要求一個膝頭、一把軟梳，以及準時的晚餐。" },
  sunny: { name: "陽光", city: "新山", shelter: "新山爪爪聯盟", story: "陽光是奶油色拉布拉多幼犬，把每條走廊都當成撿回遊戲。活力滿滿、為食物努力，已經會為零食坐下。" },
  honey: { name: "蜂蜜", city: "莎阿南", shelter: "雪蘭莪金心", story: "蜂蜜用全身搖尾巴迎接志工。對孩子溫柔，喜歡能撥水的碗，屋子安靜下來就會趴好。" },
  bean: { name: "豆子", city: "馬六甲", shelter: "馬六甲街犬計畫", story: "豆子先跟鼻子走，再聽名字。好奇的米格魯需要有圍籬的嗅聞散步，以及會笑他把晚餐吃太快的人。" },
  pip: { name: "嗶嗶", city: "亞庇", shelter: "沙巴小掌救援", story: "嗶嗶是奶油色吉娃娃，選定一個人之後就變成外套鈕扣。吵鬧的房間會怕，窩在溫暖圍巾上就勇敢。" },
  puff: { name: "泡芙", city: "古晉", shelter: "砂拉越蓬鬆救援", story: "泡芙是一朵有主見的橘色雲。他小跑步、擺姿勢，然後像小房東一樣要膝頭。愛玩、愛講話，晚上九點後意外地愛撒嬌。" },
  ranger: { name: "遊俠", city: "吉隆坡", shelter: "吉隆坡工作犬轉家園", story: "遊俠從倉庫夜班退休。忠誠、警覺，摸清出口後就很穩。他想要一份工作——就算只是幫忙叼牽繩。" },
  frost: { name: "霜霜", city: "金馬崙", shelter: "高原哈士奇之家", story: "霜霜會對吊扇唱歌，覺得每扇打開的門都是步道口。高活力、有喜劇節奏，暴衝結束後會輕輕靠過來。" },
  cali: { name: "卡莉", city: "吉隆坡", shelter: "吉隆坡三花角落", story: "卡莉是三花貓，在最高層架子上看了收容所一個月。起初害羞，後來變成頂下巴專家。米克斯短毛、愛乾淨、安靜地好笑。" },
  oyen: { name: "橘子", city: "梳邦再也", shelter: "梳邦長毛貓客廳", story: "橘子是橘長毛，認為膝頭是公共建設。親人、愛用叫聲討論食物，也樂意監督你的鍵盤。" },
  siam: { name: "暹暹", city: "喬治市", shelter: "檳城話多貓舍", story: "暹暹會播報早餐、天氣和你的郵件。年輕暹羅貓想要對話、逗貓棒，以及會回嘴的人。" },
  pearl: { name: "珍珠", city: "新山", shelter: "新山安靜房間", story: "珍珠是高齡白波斯，需要每天擦眼睛和很軟的床。沉穩、有尊嚴，黃昏時一把慢梳就能讓她安心。" },
  blue: { name: "藍藍", city: "怡保", shelter: "怡保圓臉俱樂部", story: "藍藍坐成一條吐司，審核你的歌單。獨立、沉穩，你坐在旁邊卻不伸手時，他其實很高興。" },
  ash: { name: "灰灰", city: "馬六甲", shelter: "馬六甲虎斑小屋", story: "灰灰是銀灰虎斑，會用瓶蓋玩撿回。活力剛好、和其他貓友善，並以乾淨鬍鬚為傲。" },
  cloud: { name: "雲朵", city: "八打靈再也", shelter: "八打靈再也軟著陸", story: "雲朵被抱起來會變成果凍，然後像緞帶一樣跟著你。黏人、溫柔，最開心的時候是當一條活圍巾。" },
  foldy: { name: "摺摺", city: "關丹", shelter: "彭亨摺耳救援", story: "摺摺有著名的摺耳，心也很小心。他需要不傷關節的遊戲，以及聽得見小小呼嚕的寄養家庭。房間安靜後就很甜。" },
};

export function petName(pet: ShelterPet): string {
  if (LOCALE === "zh" && PET_ZH[pet.id]) return PET_ZH[pet.id].name;
  return pet.name;
}

export function petCity(pet: ShelterPet): string {
  if (LOCALE === "zh" && PET_ZH[pet.id]) return PET_ZH[pet.id].city;
  return pet.city;
}

export function petShelter(pet: ShelterPet): string {
  if (LOCALE === "zh" && PET_ZH[pet.id]) return PET_ZH[pet.id].shelter;
  return pet.shelter;
}

export function petStory(pet: ShelterPet): string {
  if (LOCALE === "zh" && PET_ZH[pet.id]) return PET_ZH[pet.id].story;
  return pet.storyEn;
}

export function petBreed(pet: ShelterPet): string {
  try {
    return breedLabel(breedById(pet.breedId));
  } catch {
    return pet.breedEn;
  }
}
