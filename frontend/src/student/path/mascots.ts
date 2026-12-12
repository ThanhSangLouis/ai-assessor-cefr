// The six transparent companions, one for each band's landscape, and the tip each
// one says (practice_mascots.js). Art paths are written out in full so each asset is
// findable from its name.

export interface Cast {
  name: string;
  art: string;
  tip: string;
}

export const CAST: Record<string, Cast> = {
  A1: { name: "forest", art: "/static/art/adventure/mascot-forest-v3.webp", tip: "Câu ngắn cũng được, cứ nói ra nhé!" },
  A2: { name: "volcano", art: "/static/art/adventure/mascot-volcano-v3.webp", tip: "Mỗi ngày 3 phút là giữ được chuỗi!" },
  B1: { name: "snow", art: "/static/art/adventure/mascot-snow-v3.webp", tip: "Kể chuyện có mở đầu, diễn biến, kết thúc." },
  B2: { name: "river", art: "/static/art/adventure/mascot-river-v3.webp", tip: "Nêu ý kiến, rồi thêm một ví dụ nhé!" },
  C1: { name: "desert", art: "/static/art/adventure/mascot-desert-v3.webp", tip: "Dùng từ nối để bài nói mạch lạc hơn." },
  C2: { name: "flowers", art: "/static/art/adventure/mascot-flowers-v3.webp", tip: "Sắp về đích rồi, cố lên!" },
};
