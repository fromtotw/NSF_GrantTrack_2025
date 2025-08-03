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

  private categorizeGrant(grant: any): { category: string; fileCategory: string } {
    const fundProgram = grant.fundProgramName || '';
    const state = grant.awardeeStateCode || 'UNKNOWN';
    
    // Determine main category based on fund program
    let category = 'Other';
    let fileCategory = 'other';
    
    if (fundProgram.toLowerCase().includes('computer') || 
        fundProgram.toLowerCase().includes('information')) {
      category = 'Computer & Information Science';
      fileCategory = 'computer_science';
    } else if (fundProgram.toLowerCase().includes('biological') || 
               fundProgram.toLowerCase().includes('bio')) {
      category = 'Biological Sciences';
      fileCategory = 'biological_sciences';
    } else if (fundProgram.toLowerCase().includes('engineering')) {
      category = 'Engineering';
      fileCategory = 'engineering';
    } else if (fundProgram.toLowerCase().includes('mathematical') || 
               fundProgram.toLowerCase().includes('math')) {
      category = 'Mathematical Sciences';
      fileCategory = 'mathematical_sciences';
    } else if (fundProgram.toLowerCase().includes('physics') || 
               fundProgram.toLowerCase().includes('physical')) {
      category = 'Physical Sciences';
      fileCategory = 'physical_sciences';
    }

    return { category, fileCategory: `${fileCategory}_${state.toLowerCase()}` };
  }

  async fetchLastMonthGrants(): Promise<NSFGrant[]> {
    const { start, end } = this.getLastMonthDateRange();
    const grants: NSFGrant[] = [];
    let offset = 1;
    const rpp = 25; // Results per page
    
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

      console.log(`Successfully fetched ${grants.length} grants`);
      return grants;
      
    } catch (error) {
      console.error('Error fetching NSF grants:', error);
      throw new Error(`Failed to fetch NSF grants: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}
