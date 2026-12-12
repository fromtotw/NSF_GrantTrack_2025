import { MailService } from '@sendgrid/mail';
import { NSFGrant } from '@shared/schema';
import { GrantAnalysisResult } from './openai';

// SendGrid is now optional - will only error if actually used without key
if (process.env.SENDGRID_API_KEY && !process.env.SENDGRID_API_KEY.startsWith('SG.')) {
  console.warn("SENDGRID_API_KEY doesn't start with 'SG.' - may not be valid");
}

const mailService = new MailService();
if (process.env.SENDGRID_API_KEY) {
  mailService.setApiKey(process.env.SENDGRID_API_KEY);
}

export interface EmailParams {
  to: string;
  from: string;
  subject: string;
  html: string;
}

export interface GrantMatch {
  grant: NSFGrant;
  analysis: GrantAnalysisResult;
}

export class EmailService {
  async sendEmail(params: EmailParams): Promise<boolean> {
    if (!process.env.SENDGRID_API_KEY) {
      console.error('SendGrid API key not configured');
      return false;
    }
    
    try {
      await mailService.send({
        to: params.to,
        from: params.from,
        subject: params.subject,
        html: params.html,
      });
      return true;
    } catch (error) {
      console.error('SendGrid email error:', error);
      return false;
    }
  }

  // Helper function to escape HTML characters
  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  generateGrantMatchesEmail(
    matches: GrantMatch[],
    keywords: string[],
    fromEmail: string
  ): string {
    const totalFunding = matches.reduce((sum, match) => {
      const amount = parseInt(match.grant.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
      return sum + amount;
    }, 0);

    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0
      }).format(amount);
    };

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background: #0079F2; color: white; padding: 20px; text-align: center; }
        .summary { background: #f5f5f5; padding: 15px; margin: 20px 0; border-radius: 5px; }
        .grant-card { 
            border: 2px solid #0079F2; 
            margin: 25px 0; 
            padding: 20px; 
            border-radius: 8px; 
            background: #ffffff;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        h3.grant-title { 
            color: #0079F2; 
            font-size: 20px; 
            font-weight: bold; 
            margin-top: 0;
            margin-bottom: 15px;
            border-bottom: 2px solid #e7f3ff;
            padding-bottom: 10px;
            line-height: 1.3;
        }
        .grant-meta { color: #666; font-size: 14px; margin-bottom: 10px; }
        .funding { color: #28a745; font-weight: bold; }
        .relevance-score { background: #e7f3ff; padding: 5px 10px; border-radius: 3px; display: inline-block; }
        .keywords { background: #fff3cd; padding: 10px; border-radius: 3px; margin: 10px 0; }
        .reasoning { font-style: italic; color: #555; }
        .matches { color: #0079F2; font-weight: bold; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔬 NSF Grant Analysis Report</h1>
        <p>AI-powered grant matching for your research interests</p>
    </div>

    <div class="summary">
        <h2>📊 Summary</h2>
        <p><strong>Keywords:</strong> ${keywords.join(', ')}</p>
        <p><strong>Matching Grants Found:</strong> ${matches.length}</p>
        <p><strong>Total Funding:</strong> <span class="funding">${formatCurrency(totalFunding)}</span></p>
        <p><strong>Generated:</strong> ${new Date().toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        })}</p>
    </div>

    ${matches.map(match => {
        // Prepare all text content with proper HTML escaping
        const title = this.escapeHtml(match.grant.title);
        const piName = this.escapeHtml(`${match.grant.piFirstName} ${match.grant.piLastName}`);
        const institution = this.escapeHtml(match.grant.awardeeName);
        const program = this.escapeHtml(match.grant.fundProgramName || 'Not specified');
        const reasoning = this.escapeHtml(match.analysis.reasoning);
        const keyMatches = match.analysis.keyMatches.map(k => this.escapeHtml(k)).join(', ');
        
        // Handle abstract text with proper escaping and length limiting
        let abstractSection = '';
        if (match.grant.abstractText) {
            const abstractText = match.grant.abstractText.substring(0, 300);
            const escapedAbstract = this.escapeHtml(abstractText);
            const truncationMark = match.grant.abstractText.length > 300 ? '...' : '';
            abstractSection = `
            <div style="margin-top: 15px; padding-top: 10px; border-top: 1px solid #eee;">
                <strong>Abstract:</strong> ${escapedAbstract}${truncationMark}
            </div>`;
        }

        // Handle key matches section
        let keywordSection = '';
        if (match.analysis.keyMatches.length > 0) {
            keywordSection = `
            <div class="keywords">
                <strong>Key Matches:</strong> <span class="matches">${keyMatches}</span>
            </div>`;
        }

        return `
        <div class="grant-card">
            <h3 class="grant-title">${title}</h3>
            
            <div class="grant-meta">
                <strong>PI:</strong> ${piName} | 
                <strong>Institution:</strong> ${institution} | 
                <strong>Award Date:</strong> ${match.grant.date}
            </div>
            
            <div class="grant-meta">
                <strong>Program:</strong> ${program} | 
                <strong>Funding:</strong> <span class="funding">${match.grant.fundsObligatedAmt}</span>
            </div>

            <div class="grant-meta">
                <strong>Award ID:</strong> ${match.grant.id} | 
                <strong>NSF URL:</strong> <a href="https://www.nsf.gov/awardsearch/showAward?AWD_ID=${match.grant.id}" target="_blank" style="color: #0079F2;">View on NSF</a>
            </div>

            <div class="relevance-score">
                <strong>Relevance Score:</strong> ${match.analysis.relevanceScore}/100
            </div>
            ${keywordSection}
            <div class="reasoning">
                <strong>AI Analysis:</strong> ${reasoning}
            </div>
            ${abstractSection}
        </div>`;
    }).join('')}

    <div style="text-align: center; margin-top: 30px; padding: 20px; color: #666; font-size: 12px;">
        <p>This report was generated by your NSF Grant AI Agent</p>
        <p>Powered by OpenAI and the NSF Awards API</p>
    </div>
</body>
</html>`;
  }

  generateGrantRefreshSummaryEmail(grants: NSFGrant[]): string {
    const totalFunding = grants.reduce((sum, grant) => {
      const amount = Number(grant.fundsObligatedAmt.replace(/[^\d.-]/g, "")) || 0;
      return sum + amount;
    }, 0);
    const formatCurrency = (amount: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(amount);
    const largestGrants = [...grants]
      .sort((a, b) => {
        const amountA = Number(a.fundsObligatedAmt.replace(/[^\d.-]/g, "")) || 0;
        const amountB = Number(b.fundsObligatedAmt.replace(/[^\d.-]/g, "")) || 0;
        return amountB - amountA;
      })
      .slice(0, 10);
    const generatedAt = new Intl.DateTimeFormat("en-US", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "America/New_York",
    }).format(new Date());

    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;line-height:1.6;color:#25324a;margin:0;padding:24px;background:#f4f7fb">
  <div style="max-width:720px;margin:0 auto;background:#fff;border:1px solid #e5eaf1;border-radius:12px;overflow:hidden">
    <div style="background:#0b3b68;color:#fff;padding:24px">
      <h1 style="margin:0;font-size:24px">NSF Grant Refresh Summary</h1>
      <p style="margin:8px 0 0;color:#d9e8f7">New awards added to your grant tracker</p>
    </div>
    <div style="padding:24px">
      <p style="margin-top:0">The latest NSF refresh added <strong>${grants.length.toLocaleString("en-US")} new grants</strong>.</p>
      <p><strong>Combined obligated funding:</strong> ${formatCurrency(totalFunding)}</p>
      <p><strong>Refresh time:</strong> ${this.escapeHtml(generatedAt)} (Eastern Time)</p>
      <h2 style="font-size:18px;margin:28px 0 12px">Largest new awards</h2>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr>
          <th style="text-align:left;padding:10px 8px;border-bottom:1px solid #dbe3ed">Grant</th>
          <th style="text-align:left;padding:10px 8px;border-bottom:1px solid #dbe3ed">Institution</th>
          <th style="text-align:right;padding:10px 8px;border-bottom:1px solid #dbe3ed">Amount</th>
        </tr></thead>
        <tbody>${largestGrants.map((grant) => {
          const title = this.escapeHtml(grant.title);
          const institution = this.escapeHtml(grant.awardeeName || "Not listed");
          const amount = Number(grant.fundsObligatedAmt.replace(/[^\d.-]/g, "")) || 0;
          const href = `https://www.nsf.gov/awardsearch/showAward?AWD_ID=${encodeURIComponent(grant.id)}`;
          return `<tr>
            <td style="padding:10px 8px;border-bottom:1px solid #edf1f6"><a href="${href}" style="color:#1266a8">${title}</a><br><small>NSF award ${this.escapeHtml(grant.id)}</small></td>
            <td style="padding:10px 8px;border-bottom:1px solid #edf1f6">${institution}</td>
            <td style="padding:10px 8px;text-align:right;white-space:nowrap;border-bottom:1px solid #edf1f6">${formatCurrency(amount)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table>
      ${grants.length > largestGrants.length ? `<p style="color:#65748b">Showing the 10 largest grants out of ${grants.length.toLocaleString("en-US")} new awards.</p>` : ""}
    </div>
  </div>
</body>
</html>`;
  }

  async sendGrantMatches(
    matches: GrantMatch[],
    keywords: string[],
    toEmail: string,
    fromEmail: string = 'grants@nsftracker.app'
  ): Promise<boolean> {
    if (matches.length === 0) {
      console.log('No matching grants found, skipping email');
      return true;
    }

    const html = this.generateGrantMatchesEmail(matches, keywords, fromEmail);
    
    return await this.sendEmail({
      to: toEmail,
      from: fromEmail,
      subject: `🔬 ${matches.length} New NSF Grants Match Your Research Interests`,
      html
    });
  }
}