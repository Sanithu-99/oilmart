export function photoCopy(locale: string) {
  if (locale === "si") return { label: "නියෝජිත ඡායාරූපයකි", detail: "මෙය නිෂ්පාදන වර්ගය දැක්වීමට පමණි. වෙළඳ නාමය, ප්‍රමාණය හා ඇසුරුම වෙනස් විය හැක. නිවැරදි භාණ්ඩය වෙළඳසැලෙන් තහවුරු කරන්න.", credits: "ඡායාරූප මූලාශ්‍ර" };
  if (locale === "ta") return { label: "மாதிரிப் புகைப்படம்", detail: "இது பொருள் வகையைக் காட்டும் மாதிரிப் புகைப்படம். பிராண்ட், அளவு மற்றும் பொதி மாறுபடலாம். சரியான பொருளைக் கடையில் உறுதிப்படுத்தவும்.", credits: "புகைப்பட ஆதாரங்கள்" };
  return { label: "Representative photo", detail: "Category illustration only. Brand, size, colour, packaging and the exact item may differ. Confirm the product with the shop.", credits: "Photo credits" };
}
