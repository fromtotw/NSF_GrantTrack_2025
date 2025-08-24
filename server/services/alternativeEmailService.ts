import nodemailer from 'nodemailer';
import { AgentConfig } from '@shared/schema';

export interface EmailProvider {
  name: string;
  send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean>;
}

// Gmail SMTP Provider
export class GmailProvider implements EmailProvider {
  name = 'Gmail SMTP';

  async send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean> {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD // App-specific password
        }
      });

      await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: config.email,
        subject,
        html: htmlContent
      });

      return true;
    } catch (error) {
      console.error('Gmail send error:', error);
      return false;
    }
  }
}

// Outlook/Hotmail SMTP Provider
export class OutlookProvider implements EmailProvider {
  name = 'Outlook SMTP';

  async send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean> {
    try {
      const transporter = nodemailer.createTransport({
        service: 'hotmail',
        auth: {
          user: process.env.OUTLOOK_USER,
          pass: process.env.OUTLOOK_PASSWORD
        }
      });

      await transporter.sendMail({
        from: process.env.OUTLOOK_USER,
        to: config.email,
        subject,
        html: htmlContent
      });

      return true;
    } catch (error) {
      console.error('Outlook send error:', error);
      return false;
    }
  }
}

// Generic SMTP Provider
export class SMTPProvider implements EmailProvider {
  name = 'Custom SMTP';

  async send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean> {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD
        }
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: config.email,
        subject,
        html: htmlContent
      });

      return true;
    } catch (error) {
      console.error('SMTP send error:', error);
      return false;
    }
  }
}

// Resend Provider (Modern email API)
export class ResendProvider implements EmailProvider {
  name = 'Resend';

  async send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean> {
    try {
      const { Resend } = await import('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);

      const { data, error } = await resend.emails.send({
        from: 'onboarding@resend.dev',
        to: config.email,
        subject,
        html: htmlContent
      });

      if (error) {
        console.error('Resend error:', error);
        return false;
      }

      console.log('Email sent successfully with Resend:', data?.id);
      return true;
    } catch (error) {
      console.error('Resend send error:', error);
      return false;
    }
  }
}

// Mailgun Provider
export class MailgunProvider implements EmailProvider {
  name = 'Mailgun';

  async send(config: AgentConfig, subject: string, htmlContent: string): Promise<boolean> {
    try {
      const auth = Buffer.from(`api:${process.env.MAILGUN_API_KEY}`).toString('base64');
      const domain = process.env.MAILGUN_DOMAIN;
      
      const formData = new FormData();
      formData.append('from', `NSF Grants Agent <noreply@${domain}>`);
      formData.append('to', config.email);
      formData.append('subject', subject);
      formData.append('html', htmlContent);

      const response = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`
        },
        body: formData
      });

      return response.ok;
    } catch (error) {
      console.error('Mailgun send error:', error);
      return false;
    }
  }
}

// Email service that tries multiple providers
export class MultiEmailService {
  private providers: EmailProvider[] = [];

  constructor() {
    // Add providers based on available environment variables
    if (process.env.RESEND_API_KEY) {
      this.providers.push(new ResendProvider());
    }
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      this.providers.push(new GmailProvider());
    }
    if (process.env.OUTLOOK_USER && process.env.OUTLOOK_PASSWORD) {
      this.providers.push(new OutlookProvider());
    }
    if (process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMAIN) {
      this.providers.push(new MailgunProvider());
    }
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
      this.providers.push(new SMTPProvider());
    }
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.name);
  }

  async sendEmail(config: AgentConfig, subject: string, htmlContent: string): Promise<{ success: boolean, provider?: string, error?: string }> {
    if (this.providers.length === 0) {
      return { 
        success: false, 
        error: 'No email providers configured. Please set up at least one email service.' 
      };
    }

    // Try each provider in order until one succeeds
    for (const provider of this.providers) {
      console.log(`Trying to send email with ${provider.name}...`);
      
      const success = await provider.send(config, subject, htmlContent);
      if (success) {
        console.log(`Email sent successfully with ${provider.name}`);
        return { success: true, provider: provider.name };
      }
    }

    return { 
      success: false, 
      error: 'All email providers failed. Please check your email configuration.' 
    };
  }
}

export const multiEmailService = new MultiEmailService();