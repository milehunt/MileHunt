function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0e2239;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#0e2239;padding:20px 24px;">
          <span style="font-size:20px;font-weight:800;color:#ffffff;">Mile<span style="color:#f25c19;">Hunt</span></span>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#0e2239;">${escapeHtml(title)}</h1>
          ${bodyHtml}
          <p style="margin:24px 0 0;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:14px;">
            This email was sent by MileHunt. If you did not expect this message, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildVerificationCodeEmail(params: {
  name: string;
  code: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeCode = escapeHtml(params.code);
  return {
    template: 'verification_code',
    subject: `${params.code} is your MileHunt verification code`,
    text: [
      `Hi ${params.name},`,
      '',
      `Your MileHunt verification code is: ${params.code}`,
      '',
      'This code expires in 10 minutes and can only be used once.',
      'If you did not create a MileHunt account, you can ignore this email.',
    ].join('\n'),
    html: wrapEmailLayout(
      'Verify your email address',
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hi ${safeName},</p>
       <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Use this 6-digit verification code to confirm your email address:</p>
       <div style="margin:16px 0;padding:16px;text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:28px;font-weight:800;letter-spacing:6px;color:#0e2239;">${safeCode}</div>
       <p style="margin:0;font-size:13px;color:#64748b;">This code expires in 10 minutes and can only be used once.</p>`
    ),
  };
}

export function buildApprovalRequestedEmail(params: {
  name: string;
  companyName: string;
  email: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeCompany = escapeHtml(params.companyName || 'your company');
  const safeEmail = escapeHtml(params.email);
  return {
    template: 'approval_requested',
    subject: `Recruiter approval request received — ${params.companyName || 'MileHunt'}`,
    text: [
      `Hi ${params.name},`,
      '',
      `Your work email (${params.email}) has been verified.`,
      `Our team is reviewing your recruiter account request for ${params.companyName || 'your company'}.`,
      'Once approved, we will send you a confirmation email and you will be able to log in and post jobs.',
      '',
      '— The MileHunt Team',
    ].join('\n'),
    html: wrapEmailLayout(
      'Approval Request Received',
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hi ${safeName},</p>
       <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Your official work email (<strong>${safeEmail}</strong>) has been verified.</p>
       <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Our admin team is reviewing your recruiter account for <strong>${safeCompany}</strong>. Once approved, you will receive a confirmation email and can log in.</p>
       <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:12px;font-weight:700;">Status: Pending Admin Approval</span>`
    ),
  };
}

export function buildRecruiterApprovedEmail(params: {
  name: string;
  companyName: string;
  loginUrl: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeCompany = escapeHtml(params.companyName || 'your company');
  const safeLoginUrl = escapeHtml(params.loginUrl);
  return {
    template: 'recruiter_approved',
    subject: `Your MileHunt recruiter account is approved!`,
    text: [
      `Hi ${params.name},`,
      '',
      `Good news! Your recruiter account for ${params.companyName || 'your company'} has been approved by the MileHunt Admin team.`,
      '',
      `You can now log in at: ${params.loginUrl}`,
      '',
      '— The MileHunt Team',
    ].join('\n'),
    html: wrapEmailLayout(
      'Recruiter Account Approved',
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hi ${safeName},</p>
       <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">Good news! Your recruiter account for <strong>${safeCompany}</strong> has been approved. You can now log in, post verified jobs, and review applicants.</p>
       <a href="${safeLoginUrl}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#f25c19;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Log in to MileHunt</a>
       <p style="margin:14px 0 0;font-size:12px;color:#64748b;">Or open: ${safeLoginUrl}</p>`
    ),
  };
}

export function buildRecruiterRejectedEmail(params: {
  name: string;
  companyName: string;
  reason?: string;
}) {
  const safeName = escapeHtml(params.name);
  const safeCompany = escapeHtml(params.companyName || 'your company');
  const reasonLine = params.reason?.trim();
  return {
    template: 'recruiter_rejected',
    subject: `Update on your MileHunt recruiter account request`,
    text: [
      `Hi ${params.name},`,
      '',
      `We reviewed your recruiter account request for ${params.companyName || 'your company'} and are unable to approve it at this time.`,
      ...(reasonLine ? ['', `Reason: ${reasonLine}`] : []),
      '',
      'If you believe this was a mistake, please reach out to us via the MileHunt contact page.',
      '',
      '— The MileHunt Team',
    ].join('\n'),
    html: wrapEmailLayout(
      'Recruiter Request Not Approved',
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hi ${safeName},</p>
       <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">We reviewed your recruiter account request for <strong>${safeCompany}</strong> and are unable to approve it at this time.</p>
       ${reasonLine ? `<div style="margin:14px 0;padding:12px 14px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;font-size:13px;color:#9f1239;"><strong>Reason:</strong> ${escapeHtml(reasonLine)}</div>` : ''}
       <p style="margin:12px 0 0;font-size:13px;color:#64748b;">If you believe this was a mistake, please reply or contact our support team.</p>`
    ),
  };
}
