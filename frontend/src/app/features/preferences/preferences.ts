import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Settings {
  theme: string;
  language: string;
  emailNotifications: boolean;
}
interface Notice {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
export interface Inbox {
  items: Notice[];
  unreadCount: number;
}
const arabic: Record<string, string> = {
  Settings: 'الإعدادات',
  Notifications: 'الإشعارات',
  'My account': 'حسابي',
  Theme: 'المظهر',
  Language: 'اللغة',
  Dark: 'داكن',
  Light: 'فاتح',
  'Email notifications': 'إشعارات البريد الإلكتروني',
  Save: 'حفظ',
  Saved: 'تم الحفظ',
  'Loading…': 'جارٍ التحميل…',
  'Try again': 'حاول مجددًا',
  'Request failed': 'تعذر إتمام الطلب',
  'Mark all as read': 'تحديد الكل كمقروء',
  'Mark as read': 'تحديد كمقروء',
  'No notifications': 'لا توجد إشعارات',
  Unread: 'غير مقروءة',
  'Booking confirmed': 'تم تأكيد الحجز',
  'Booking rejected': 'تم رفض الحجز',
  Updated: 'تم التحديث',
  Refresh: 'تحديث',
  Dashboard: 'لوحة التحكم',
  'My halls': 'قاعاتي',
  Bookings: 'الحجوزات',
  'Sign out': 'تسجيل الخروج',
  'Browse halls': 'تصفح القاعات',
  'Full name': 'الاسم الكامل',
  'Phone (optional)': 'الهاتف (اختياري)',
  'Save profile': 'حفظ الملف الشخصي',
  'Mawed home': 'الرئيسية',
  'Wedding hall booking': 'حجز قاعات الأفراح',
  'Recent bookings': 'أحدث الحجوزات',
  'Booking status': 'حالات الحجز',
  'Total bookings': 'إجمالي الحجوزات',
  'Total halls': 'إجمالي القاعات',
  'Active halls': 'القاعات النشطة',
  'Registered users': 'المستخدمون المسجلون',
  Customers: 'العملاء',
  Owners: 'المالكون',
  'Booking report': 'تقرير الحجوزات',
  'Run report': 'عرض التقرير',
  'Export CSV': 'تصدير CSV',
  From: 'من',
  To: 'إلى',
  Status: 'الحالة',
  All: 'الكل',
  Search: 'بحث',
  'My bookings': 'حجوزاتي',
  'All bookings': 'كل الحجوزات',
  'Hall bookings': 'حجوزات القاعات',
  'Wedding halls': 'قاعات الأفراح',
  'All halls': 'كل القاعات',
  'View details →': 'عرض التفاصيل ←',
  'Price details': 'تفاصيل السعر',
  Confirm: 'تأكيد',
  Reject: 'رفض',
  'Cancel request': 'إلغاء الطلب',
  Next: 'التالي',
  Previous: 'السابق',
  'Event date': 'تاريخ الحفل',
  Guests: 'الضيوف',
  'Request a full day': 'طلب حجز ليوم كامل',
  'Submit request': 'إرسال الطلب',
  'Check price and availability': 'التحقق من السعر والتوافر',
  'Optional services': 'خدمات اختيارية',
  'Hall': 'القاعة',
  'Customer': 'العميل',
  'Date': 'التاريخ',
  'No bookings found.': 'لا توجد حجوزات.',
  'Add hall': 'إضافة قاعة',
  'Hall name': 'اسم القاعة',
  'City': 'المدينة',
  'Min. guests': 'أقل عدد ضيوف',
  'Min. ILS': 'أقل سعر بالشيكل',
  'Max. ILS': 'أعلى سعر بالشيكل',
  'Sort by': 'ترتيب حسب',
  'Daily price': 'السعر اليومي',
  'Capacity': 'السعة',
  'Order': 'الترتيب',
  'Lowest first': 'الأقل أولًا',
  'Highest first': 'الأعلى أولًا',
  'Reset': 'إعادة ضبط',
  'Please wait…': 'يرجى الانتظار…',
  'Edit': 'تعديل',
  'Hall or customer': 'القاعة أو العميل',
  'Requested': 'تاريخ الطلب',
  'Price': 'السعر',
  'Ascending': 'تصاعدي',
  'Descending': 'تنازلي',
  'No matching bookings.': 'لا توجد حجوزات مطابقة.',
  'Check the date and price first, then choose any extras.': 'تحقق من التاريخ والسعر ثم اختر الخدمات الإضافية.',
  'The owner will review your request. The day is reserved only after confirmation.': 'سيراجع المالك طلبك. يُحجز اليوم عند التأكيد فقط.',
  'Total': 'الإجمالي',
  'flat fee': 'سعر ثابت',
  'per guest': 'لكل ضيف',
  'guests': 'ضيف',
  'ILS / day': 'شيكل يوميًا',
  'Backend connected': 'الخادم متصل',
  PENDING: 'قيد الانتظار',
  REJECTED: 'مرفوض',
  CONFIRMED: 'مؤكد',
  CANCELLED: 'ملغى',
};
@Injectable({ providedIn: 'root' })
export class Preferences {
  private http = inject(HttpClient);
  private url = environment.apiBaseUrl;
  settings = signal<Settings | null>(null);
  failed = signal(false);
  unread = signal<number | null>(null);
  t(key: string) {
    return this.settings()?.language === 'ar' ? (arabic[key] ?? key) : key;
  }
  load() {
    return this.http.get<Settings>(this.url + '/preferences');
  }
  save(input: Settings) {
    return this.http.patch<Settings>(this.url + '/preferences', input);
  }
  inbox() {
    return this.http.get<Inbox>(this.url + '/notifications');
  }
  read(id?: string) {
    return this.http.patch(this.url + '/notifications/' + (id ? id + '/read' : 'read-all'), {});
  }
}
