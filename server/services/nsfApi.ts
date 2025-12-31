import axios from 'axios';
import { NSFGrant } from '@shared/schema';

const NSF_API_BASE = 'http://api.nsf.gov/services/v1/awards.json';

interface NSFApiResponse {
  response: {
    award?: Array<{
      agency?: string;
      awardeeCity?: string;
      awardeeName?: string;
      awardeeStateCode?: string;
      awardeeZipCode?: string;
      date?: string;
      startDate?: string;
      expDate?: string;
      fundsObligatedAmt?: string;
      estimatedTotalAmt?: string;
      id?: string;
      piFirstName?: string;
      piLastName?: string;
      piEmail?: string;
      title?: string;
      abstractText?: string;
      fundProgramName?: string;
      cfdaNumber?: string;
      transType?: string;
      perfCity?: string;
      perfStateCode?: string;
      perfLocation?: string;
      coPDPI?: string;
      poName?: string;
      poEmail?: string;
      poPhone?: string;
      primaryProgram?: string;
    }>;
    serviceNotification?: Array<{
      notificationType: string;
      notificationCode: string;
      notificationMessage: string;
    }>;
  };
}

export class NSFApiService {
  private getMonthDateRange(year: number, month: number): { start: string; end: string } {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0); // Last day of the month
    
    const formatDate = (date: Date) => {
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const year = date.getFullYear();
      return `${month}/${day}/${year}`;
    };

    return {
      start: formatDate(startDate),
      end: formatDate(endDate)
    };
  }

  private getLastMonthDateRange(): { start: string; end: string } {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    
    const formatDate = (date: Date) => {
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const year = date.getFullYear();
      return `${month}/${day}/${year}`;
    };

    return {
      start: formatDate(lastMonth),
      end: formatDate(endOfLastMonth)
    };
  }

  private getAllMonthsSince2023(): Array<{year: number, month: number}> {
    const months = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-based month
    
    // Start from January 2023, include current month for automatic refresh
    for (let year = 2023; year <= currentYear; year++) {
      const startMonth = year === 2023 ? 1 : 1;
      const endMonth = year === currentYear ? currentMonth : 12; // Include current month
      
      for (let month = startMonth; month <= endMonth; month++) {
        months.push({ year, month });
      }
    }
    
    return months;
  }

  private categorizeGrant(grant: any): { category: string; fileCategory: string } {
    const fundProgram = grant.fundProgramName || '';
    const primaryProgram = grant.primaryProgram || '';
    const title = grant.title || '';
    const abstractText = grant.abstractText || '';
    const state = grant.awardeeStateCode || 'UNKNOWN';
    
    // Combine all text fields for better categorization
    const allText = (fundProgram + ' ' + primaryProgram + ' ' + title + ' ' + abstractText).toLowerCase();
    
    // Determine main category based on fund program and other fields
    let category = 'Other';
    let fileCategory = 'other';
    
    // Computer & Information Science
    if (allText.includes('computer') || allText.includes('information') || 
        allText.includes('cyberspace') || allText.includes('cybersecurity') ||
        allText.includes('networking') || allText.includes('software') ||
        allText.includes('hardware') || allText.includes('algorithmic') ||
        allText.includes('computational') || fundProgram.includes('CI') ||
        fundProgram.includes('CISE')) {
      category = 'Computer & Information Science';
      fileCategory = 'computer_science';
    }
    // Biological Sciences
    else if (allText.includes('biological') || allText.includes('bio') ||
             allText.includes('ecology') || allText.includes('evolution') ||
             allText.includes('genetics') || allText.includes('molecular') ||
             allText.includes('cellular') || allText.includes('organism') ||
             allText.includes('biodiversity') || allText.includes('neuroscience')) {
      category = 'Biological Sciences';
      fileCategory = 'biological_sciences';
    }
    // Engineering
    else if (allText.includes('engineering') || allText.includes('engineer') ||
             fundProgram.includes('EPMD') || fundProgram.includes('CMMI') ||
             allText.includes('manufacturing') || allText.includes('materials') ||
             allText.includes('mechanical') || allText.includes('electrical') ||
             allText.includes('civil') || allText.includes('chemical engineering')) {
      category = 'Engineering';
      fileCategory = 'engineering';
    }
    // Mathematical Sciences
    else if (allText.includes('mathematical') || allText.includes('mathematics') ||
             allText.includes('algebra') || allText.includes('geometry') ||
             allText.includes('analysis') || allText.includes('statistics') ||
             allText.includes('probability') || fundProgram.includes('APPLIED MATHEMATICS') ||
             fundProgram.includes('GEOMETRIC ANALYSIS') || fundProgram.includes('ANALYSIS PROGRAM')) {
      category = 'Mathematical Sciences';
      fileCategory = 'mathematical_sciences';
    }
    // Chemistry (check before Physical Sciences to avoid overlap)
    else if (allText.includes('chemistry') || allText.includes('chemical') ||
             allText.includes('catalysis') || allText.includes('synthesis') ||
             allText.includes('reaction') || allText.includes('molecules') ||
             fundProgram.includes('CHE') || fundProgram.includes('Chemical')) {
      category = 'Chemistry';
      fileCategory = 'chemistry';
    }
    // Physical Sciences
    else if (allText.includes('physics') || allText.includes('physical') ||
             allText.includes('astronomy') || allText.includes('quantum') ||
             allText.includes('atomic') || allText.includes('materials research') ||
             allText.includes('condensed matter') || allText.includes('optics')) {
      category = 'Physical Sciences';
      fileCategory = 'physical_sciences';
    }
    // Geosciences
    else if (allText.includes('geoscience') || allText.includes('geology') ||
             allText.includes('atmospheric') || allText.includes('oceanography') ||
             allText.includes('earth') || allText.includes('climate') ||
             allText.includes('hydrology') || fundProgram.includes('GEO')) {
      category = 'Geosciences';
      fileCategory = 'geosciences';
    }
    // Social Sciences
    else if (allText.includes('social') || allText.includes('psychology') ||
             allText.includes('anthropology') || allText.includes('sociology') ||
             allText.includes('economics') || allText.includes('political') ||
             allText.includes('linguistics') || allText.includes('behavioral') ||
             allText.includes('cultural') || allText.includes('society')) {
      category = 'Social Sciences';
      fileCategory = 'social_sciences';
    }
    // Education
    else if (allText.includes('education') || allText.includes('teaching') ||
             allText.includes('learning') || allText.includes('student') ||
             allText.includes('curriculum') || allText.includes('pedagogy') ||
             fundProgram.includes('IUSE') || fundProgram.includes('Advanced Tech Education') ||
             fundProgram.includes('TwoYear College') || fundProgram.includes('I-Corps')) {
      category = 'Education';
      fileCategory = 'education';
    }
    // Environmental Sciences
    else if (allText.includes('environmental') || allText.includes('environment') ||
             allText.includes('sustainability') || allText.includes('conservation') ||
             allText.includes('pollution') || allText.includes('renewable') ||
             allText.includes('green technology') || fundProgram.includes('EnvE')) {
      category = 'Environmental Sciences';
      fileCategory = 'environmental_sciences';
    }

    return { category, fileCategory: `${fileCategory}_${state.toLowerCase()}` };
  }

  async fetchGrantsForMonth(year: number, month: number): Promise<NSFGrant[]> {
    const { start, end } = this.getMonthDateRange(year, month);
    const grants: NSFGrant[] = [];
    let offset = 0; // NSF API offset starts at 0 per official documentation
    const rpp = 25; // Results per page (max allowed by NSF API)
    
    try {
      console.log(`Fetching NSF grants for ${year}-${String(month).padStart(2, '0')} from ${start} to ${end}`);
      
      while (true) {
        const params = new URLSearchParams({
          dateStart: start,
          dateEnd: end,
          rpp: rpp.toString(),
          offset: offset.toString(),
          printFields: 'id,agency,title,abstractText,awardeeCity,awardeeName,awardeeStateCode,awardeeZipCode,date,startDate,expDate,fundsObligatedAmt,estimatedTotalAmt,piFirstName,piLastName,piEmail,fundProgramName,cfdaNumber,transType,perfCity,perfStateCode,perfLocation,coPDPI,poName,poEmail,poPhone,primaryProgram'
        });

        const response = await axios.get<NSFApiResponse>(`${NSF_API_BASE}?${params}`, {
          timeout: 30000,
          headers: {
            'User-Agent': 'NSF-Grant-Tracker/1.0'
          }
        });

        if (response.data.response.serviceNotification) {
          const error = response.data.response.serviceNotification[0];
          throw new Error(`NSF API Error: ${error.notificationMessage}`);
        }

        const awards = response.data.response.award || [];
        
        if (awards.length === 0) {
          break; // No more results
        }

        for (const award of awards) {
          if (award.id && award.title && award.awardeeName) {
            const { category } = this.categorizeGrant(award);
            
            const grant: NSFGrant = {
              id: award.id,
              agency: award.agency || 'NSF',
              title: award.title,
              abstractText: award.abstractText || '',
              awardeeCity: award.awardeeCity || '',
              awardeeName: award.awardeeName,
              awardeeStateCode: award.awardeeStateCode || '',
              awardeeZipCode: award.awardeeZipCode || '',
              date: award.date || '',
              startDate: award.startDate || '',
              expDate: award.expDate || '',
              fundsObligatedAmt: award.fundsObligatedAmt || '0',
              estimatedTotalAmt: award.estimatedTotalAmt || '0',
              piFirstName: award.piFirstName || '',
              piLastName: award.piLastName || '',
              piEmail: award.piEmail || '',
              fundProgramName: award.fundProgramName || '',
              cfdaNumber: award.cfdaNumber || '',
              transType: award.transType || '',
              perfCity: award.perfCity || '',
              perfStateCode: award.perfStateCode || '',
              perfLocation: award.perfLocation || '',
              coPDPI: award.coPDPI || '',
              poName: award.poName || '',
              poEmail: award.poEmail || '',
              poPhone: award.poPhone || '',
              primaryProgram: award.primaryProgram || '',
              fetchedAt: new Date().toISOString(),
              category,
              fileCategory: `${year}-${String(month).padStart(2, '0')}`
            };
            
            grants.push(grant);
          }
        }

        // Check if we got fewer results than requested (last page)
        if (awards.length < rpp) {
          break;
        }

        offset += rpp;
        
        // Rate limiting - be respectful to NSF API
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      console.log(`Successfully fetched ${grants.length} grants for ${year}-${String(month).padStart(2, '0')}`);
      return grants;
      
    } catch (error) {
      console.error(`Error fetching NSF grants for ${year}-${month}:`, error);
      throw new Error(`Failed to fetch NSF grants for ${year}-${month}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async fetchAllHistoricalGrants(): Promise<void> {
    console.log('Starting to fetch all historical grants from January 2023 to today...');
    const months = this.getAllMonthsSince2023();
    
    for (const { year, month } of months) {
      try {
        const grants = await this.fetchGrantsForMonth(year, month);
        
        if (grants.length > 0) {
          // Save grants to CSV file
          const { FileManager } = await import('./fileManager');
          const fileManager = new FileManager();
          await fileManager.saveGrantsForMonth(grants, year, month);
        }
        
        // Wait 2 seconds between months to be respectful to the API
        await new Promise(resolve => setTimeout(resolve, 2000));
      } catch (error) {
        console.error(`Failed to fetch grants for ${year}-${month}:`, error);
        // Continue with next month even if one fails
      }
    }
    
    console.log('Finished fetching all historical grants!');
  }

  async fetchRecentGrants(days: number = 7): Promise<NSFGrant[]> {
    // Fetch grants from the last N days
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - days);
    
    const formatDate = (date: Date) => {
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const year = date.getFullYear();
      return `${month}/${day}/${year}`;
    };

    const start = formatDate(startDate);
    const end = formatDate(now);
    const grants: NSFGrant[] = [];
    let offset = 0; // NSF API offset starts at 0 per official documentation
    const rpp = 25; // Results per page (max allowed by NSF API)
    
    try {
      console.log(`Fetching NSF grants from last ${days} days: ${start} to ${end}`);
      
      while (true) {
        const params = new URLSearchParams({
          dateStart: start,
          dateEnd: end,
          rpp: rpp.toString(),
          offset: offset.toString(),
          printFields: 'id,agency,title,abstractText,awardeeCity,awardeeName,awardeeStateCode,awardeeZipCode,date,startDate,expDate,fundsObligatedAmt,estimatedTotalAmt,piFirstName,piLastName,piEmail,fundProgramName,cfdaNumber,transType,perfCity,perfStateCode,perfLocation,coPDPI,poName,poEmail,poPhone,primaryProgram'
        });

        const response = await axios.get<NSFApiResponse>(`${NSF_API_BASE}?${params}`, {
          timeout: 30000,
          headers: {
            'User-Agent': 'NSF-Grant-Tracker/1.0'
          }
        });

        if (response.data.response.serviceNotification) {
          const error = response.data.response.serviceNotification[0];
          throw new Error(`NSF API Error: ${error.notificationMessage}`);
        }

        const awards = response.data.response.award || [];
        
        if (awards.length === 0) {
          break; // No more results
        }

        for (const award of awards) {
          if (award.id && award.title && award.awardeeName) {
            const { category, fileCategory } = this.categorizeGrant(award);
            
            const grant: NSFGrant = {
              id: award.id,
              agency: award.agency || 'NSF',
              title: award.title,
              abstractText: award.abstractText || '',
              awardeeCity: award.awardeeCity || '',
              awardeeName: award.awardeeName,
              awardeeStateCode: award.awardeeStateCode || '',
              awardeeZipCode: award.awardeeZipCode || '',
              date: award.date || '',
              startDate: award.startDate || '',
              expDate: award.expDate || '',
              fundsObligatedAmt: award.fundsObligatedAmt || '0',
              estimatedTotalAmt: award.estimatedTotalAmt || '0',
              piFirstName: award.piFirstName || '',
              piLastName: award.piLastName || '',
              piEmail: award.piEmail || '',
              fundProgramName: award.fundProgramName || '',
              cfdaNumber: award.cfdaNumber || '',
              transType: award.transType || '',
              perfCity: award.perfCity || '',
              perfStateCode: award.perfStateCode || '',
              perfLocation: award.perfLocation || '',
              coPDPI: award.coPDPI || '',
              poName: award.poName || '',
              poEmail: award.poEmail || '',
              poPhone: award.poPhone || '',
              primaryProgram: award.primaryProgram || '',
              fetchedAt: new Date().toISOString(),
              category,
              fileCategory
            };
            
            grants.push(grant);
          }
        }

        // Check if we got fewer results than requested (last page)
        if (awards.length < rpp) {
          break;
        }

        offset += rpp;
        
        // Rate limiting - be respectful to NSF API
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log(`Successfully fetched ${grants.length} recent grants from last ${days} days`);
      return grants;
      
    } catch (error) {
      console.error(`Error fetching recent NSF grants (${days} days):`, error);
      throw new Error(`Failed to fetch recent NSF grants: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async fetchLastMonthGrants(): Promise<NSFGrant[]> {
    const { start, end } = this.getLastMonthDateRange();
    const grants: NSFGrant[] = [];
    let offset = 0; // NSF API offset starts at 0 per official documentation
    const rpp = 25; // Results per page (max allowed by NSF API)
    
    try {
      console.log(`Fetching NSF grants from ${start} to ${end}`);
      
      while (true) {
        const params = new URLSearchParams({
          dateStart: start,
          dateEnd: end,
          rpp: rpp.toString(),
          offset: offset.toString(),
          printFields: 'id,agency,title,abstractText,awardeeCity,awardeeName,awardeeStateCode,awardeeZipCode,date,startDate,expDate,fundsObligatedAmt,estimatedTotalAmt,piFirstName,piLastName,piEmail,fundProgramName,cfdaNumber,transType,perfCity,perfStateCode,perfLocation,coPDPI,poName,poEmail,poPhone,primaryProgram'
        });

        const response = await axios.get<NSFApiResponse>(`${NSF_API_BASE}?${params}`, {
          timeout: 30000,
          headers: {
            'User-Agent': 'NSF-Grant-Tracker/1.0'
          }
        });

        if (response.data.response.serviceNotification) {
          const error = response.data.response.serviceNotification[0];
          throw new Error(`NSF API Error: ${error.notificationMessage}`);
        }

        const awards = response.data.response.award || [];
        
        if (awards.length === 0) {
          break; // No more results
        }

        for (const award of awards) {
          if (award.id && award.title && award.awardeeName) {
            const { category, fileCategory } = this.categorizeGrant(award);
            
            const grant: NSFGrant = {
              id: award.id,
              agency: award.agency || 'NSF',
              title: award.title,
              abstractText: award.abstractText || '',
              awardeeCity: award.awardeeCity || '',
              awardeeName: award.awardeeName,
              awardeeStateCode: award.awardeeStateCode || '',
              awardeeZipCode: award.awardeeZipCode || '',
              date: award.date || '',
              startDate: award.startDate || '',
              expDate: award.expDate || '',
              fundsObligatedAmt: award.fundsObligatedAmt || '0',
              estimatedTotalAmt: award.estimatedTotalAmt || '0',
              piFirstName: award.piFirstName || '',
              piLastName: award.piLastName || '',
              piEmail: award.piEmail || '',
              fundProgramName: award.fundProgramName || '',
              cfdaNumber: award.cfdaNumber || '',
              transType: award.transType || '',
              perfCity: award.perfCity || '',
              perfStateCode: award.perfStateCode || '',
              perfLocation: award.perfLocation || '',
              coPDPI: award.coPDPI || '',
              poName: award.poName || '',
              poEmail: award.poEmail || '',
              poPhone: award.poPhone || '',
              primaryProgram: award.primaryProgram || '',
              fetchedAt: new Date().toISOString(),
              category,
              fileCategory
            };
            
            grants.push(grant);
          }
        }

        // Check if we got fewer results than requested (last page)
        if (awards.length < rpp) {
          break;
        }

        offset += rpp;
        
        // Rate limiting - be respectful to NSF API
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log(`Successfully fetched ${grants.length} grants from last month`);
      return grants;
      
    } catch (error) {
      console.error('Error fetching last month NSF grants:', error);
      throw new Error(`Failed to fetch last month NSF grants: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
