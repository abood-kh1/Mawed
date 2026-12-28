import { computed, inject, Injectable, signal } from '@angular/core';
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
  Active: 'نشطة',
  Inactive: 'غير نشطة',
  Deactivate: 'تعطيل',
  Reactivate: 'إعادة تفعيل',
  'Checking connection…': 'جارٍ الاتصال…',
  'Backend unavailable': 'تعذر الاتصال بالخادم',
  Mawed: 'موعد',
  Home: 'الرئيسية',
  Menu: 'القائمة',
  'Sign in': 'تسجيل الدخول',
  'Your day starts here': 'يومك يبدأ هنا',
  'Find your wedding hall': 'اختَر قاعة زفافك',
  'Compare halls, choose your date and request a full day.':
    'قارن القاعات، واختر موعدك، وأرسل طلب حجز ليوم كامل.',
  'Explore halls': 'اكتشف القاعات',
  'View all': 'عرض الكل',
  'How it works': 'كيف تحجز؟',
  'Choose a hall': 'اختر القاعة',
  'Pick a date': 'حدّد التاريخ',
  'Send a request': 'أرسل الطلب',
  'Compare prices, cities and capacity.': 'قارن الأسعار والمدن والسعة.',
  'Check availability and select extras.': 'تحقق من التوافر واختر الخدمات الإضافية.',
  'Track the owner’s reply in Bookings.': 'تابع رد المالك في صفحة الحجوزات.',
  'Create account': 'إنشاء حساب',
  Email: 'البريد الإلكتروني',
  Password: 'كلمة المرور',
  'Confirm password': 'تأكيد كلمة المرور',
  'Account type': 'نوع الحساب',
  'Hall owner': 'مالك قاعة',
  Register: 'تسجيل',
  'Create an account': 'إنشاء حساب جديد',
  'Back to sign in': 'العودة لتسجيل الدخول',
  'Use 12 to 128 characters.': 'استخدم من 12 إلى 128 حرفًا.',
  'No photo': 'لا توجد صورة',
  'Sign in to request a booking': 'سجّل الدخول لطلب الحجز',
  'Manage accounts': 'إدارة الحسابات',
  'Search name or email': 'الاسم أو البريد الإلكتروني',
  Role: 'الدور',
  'All roles': 'كل الأدوار',
  'All statuses': 'كل الحالات',
  Created: 'تاريخ الإنشاء',
  Name: 'الاسم',
  'Apply filters': 'تطبيق الفلاتر',
  'Loading accounts…': 'جارٍ تحميل الحسابات…',
  Account: 'الحساب',
  Action: 'الإجراء',
  'No accounts match these filters.': 'لا توجد حسابات مطابقة.',
  CUSTOMER: 'عميل',
  OWNER: 'مالك',
  ADMIN: 'مشرف',
  'Save hall': 'حفظ القاعة',
  'Edit hall': 'تعديل القاعة',
  Address: 'العنوان',
  'Daily price (ILS)': 'السعر اليومي (شيكل)',
  'Description (optional)': 'الوصف (اختياري)',
  'Image URL (optional)': 'رابط الصورة (اختياري)',
  'Latitude (optional)': 'خط العرض (اختياري)',
  'Longitude (optional)': 'خط الطول (اختياري)',
  Cancel: 'إلغاء',
  'You have no halls yet.': 'لم تضف قاعات بعد.',
  'No halls match your search.': 'لا توجد قاعات مطابقة.',
  'Find coordinates': 'البحث عن الإحداثيات',
  'Searching…': 'جارٍ البحث…',
  'Search by city or address using': 'البحث بالمدينة أو العنوان عبر',
  'Enter a city or address (2–200 characters).': 'أدخل مدينة أو عنوانًا من حرفين إلى 200 حرف.',
  'Choose a location to fill the coordinates.': 'اختر موقعًا لتعبئة الإحداثيات.',
  'No results. Enter coordinates manually.': 'لم نجد نتائج. يمكنك إدخال الإحداثيات يدويًا.',
  'Location search unavailable. Enter coordinates manually.': 'البحث غير متاح. يمكنك إدخال الإحداثيات يدويًا.',
  'Coordinates updated. Save the hall to keep them.': 'تم تحديث الإحداثيات. احفظ القاعة لتثبيتها.',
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
  Hall: 'القاعة',
  Customer: 'العميل',
  Date: 'التاريخ',
  'No bookings found.': 'لا توجد حجوزات.',
  'Add hall': 'إضافة قاعة',
  'Hall name': 'اسم القاعة',
  City: 'المدينة',
  'Min. guests': 'أقل عدد ضيوف',
  'Min. ILS': 'أقل سعر بالشيكل',
  'Max. ILS': 'أعلى سعر بالشيكل',
  'Sort by': 'ترتيب حسب',
  'Daily price': 'السعر اليومي',
  Capacity: 'السعة',
  Order: 'الترتيب',
  'Lowest first': 'الأقل أولًا',
  'Highest first': 'الأعلى أولًا',
  Reset: 'إعادة ضبط',
  'Please wait…': 'يرجى الانتظار…',
  Edit: 'تعديل',
  'Hall or customer': 'القاعة أو العميل',
  Requested: 'تاريخ الطلب',
  Price: 'السعر',
  Ascending: 'تصاعدي',
  Descending: 'تنازلي',
  'No matching bookings.': 'لا توجد حجوزات مطابقة.',
  'Check the date and price first, then choose any extras.':
    'تحقق من التاريخ والسعر ثم اختر الخدمات الإضافية.',
  'The owner will review your request. The day is reserved only after confirmation.':
    'سيراجع المالك طلبك. يُحجز اليوم عند التأكيد فقط.',
  Total: 'الإجمالي',
  'flat fee': 'سعر ثابت',
  'per guest': 'لكل ضيف',
  guests: 'ضيف',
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
  guestLanguage = signal('en');
  language = computed(() => this.settings()?.language ?? this.guestLanguage());
  t(key: string) {
    return this.language() === 'ar' ? (arabic[key] ?? key) : key;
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
