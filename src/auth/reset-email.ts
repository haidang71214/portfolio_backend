const WORDS = {
  vi: {
    subject: 'Mã đặt lại mật khẩu DenDen',
    title: 'Đặt lại mật khẩu',
    body: 'Nhập mã này vào ô đang mở trên trang web để đặt mật khẩu mới:',
    end: 'Mã dùng được trong 15 phút. Nếu bạn không yêu cầu, cứ bỏ qua email này, mật khẩu của bạn vẫn giữ nguyên.',
  },
  en: {
    subject: 'Your DenDen password reset code',
    title: 'Reset your password',
    body: 'Enter this code in the window open on the website to set a new password:',
    end: 'The code works for 15 minutes. If you did not ask for it, ignore this email and your password stays the same.',
  },
  zh: {
    subject: 'DenDen 密码重置验证码',
    title: '重置密码',
    body: '请在网站上打开的窗口中输入此验证码，然后设置新密码：',
    end: '验证码 15 分钟内有效。如果不是你本人操作，请忽略此邮件，你的密码不会改变。',
  },
};

/** The site sends the language the person picked in Accept-Language. */
export function resetEmail(code: string, acceptLanguage = 'vi') {
  const asked = acceptLanguage.slice(0, 2).toLowerCase();
  const lang = asked === 'en' || asked === 'zh' ? asked : 'vi';
  const { subject, title, body, end } = WORDS[lang];
  const html = `<div lang="${lang}" style="font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1f1d3d;line-height:1.6">
<h1 style="font-size:22px;margin:0 0 12px">${title}</h1>
<p style="margin:0 0 16px">${body}</p>
<p style="font-size:30px;font-weight:700;letter-spacing:4px;background:#f3f4f7;border-radius:10px;padding:16px;text-align:center;margin:0 0 16px">${code}</p>
<p style="margin:0;color:#5a5a78;font-size:14px">${end}</p>
</div>`;
  return { subject, html };
}
