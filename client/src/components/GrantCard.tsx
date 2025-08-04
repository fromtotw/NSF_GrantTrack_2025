import { NSFGrant } from '@shared/schema';
import { User, University, MapPin, Calendar, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface GrantCardProps {
  grant: NSFGrant;
  isNew?: boolean;
}

export default function GrantCard({ grant, isNew }: GrantCardProps) {
  const formatCurrency = (amount: string) => {
    const num = parseInt(amount.replace(/[^\d]/g, '')) || 0;
    return `$${num.toLocaleString()}`;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getCategoryColor = (category: string) => {
    switch (category.toLowerCase()) {
      case 'computer & information science':
        return 'bg-blue-100 text-blue-800';
      case 'biological sciences':
        return 'bg-green-100 text-green-800';
      case 'engineering':
        return 'bg-orange-100 text-orange-800';
      case 'mathematical sciences':
        return 'bg-purple-100 text-purple-800';
      case 'physical sciences':
        return 'bg-indigo-100 text-indigo-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getNSFAwardURL = (awardId: string) => {
    return `https://www.nsf.gov/awardsearch/showAward?AWD_ID=${awardId}`;
  };

  return (
    <div className="p-4 md:p-6 hover:bg-gray-50 transition-colors border-b border-gray-200">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between space-y-4 lg:space-y-0">
        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-3 mb-3">
            <h3 className="text-lg font-medium text-gray-900 break-words">
              <a 
                href={getNSFAwardURL(grant.id)} 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-primary transition-colors"
              >
                {grant.title}
              </a>
            </h3>
            {isNew && (
              <Badge className="bg-blue-100 text-primary w-fit">
                New
              </Badge>
            )}
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-4 text-sm text-gray-600 mb-3">
            <div className="flex items-center space-x-1">
              <User className="w-4 h-4 flex-shrink-0" />
              <span className="break-words">{grant.piFirstName} {grant.piLastName}</span>
            </div>
            <div className="flex items-center space-x-1">
              <University className="w-4 h-4 flex-shrink-0" />
              <span className="break-words">{grant.awardeeName}</span>
            </div>
            <div className="flex items-center space-x-1">
              <MapPin className="w-4 h-4 flex-shrink-0" />
              <span className="break-words">{grant.awardeeCity}, {grant.awardeeStateCode}</span>
            </div>
            <div className="flex items-center space-x-1">
              <Calendar className="w-4 h-4 flex-shrink-0" />
              <span>{formatDate(grant.date)}</span>
            </div>
          </div>
          
          {grant.abstractText && (
            <p className="text-sm text-gray-700 mb-3 break-words">
              {grant.abstractText.slice(0, 200)}
              {grant.abstractText.length > 200 && '...'}
            </p>
          )}
          
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <Badge className={getCategoryColor(grant.category)}>
              {grant.category}
            </Badge>
            <span className="text-xs text-gray-500 font-mono break-all">
              Award #{grant.id}
            </span>
          </div>
        </div>
        
        <div className="lg:ml-6 lg:flex-shrink-0 lg:text-right border-t lg:border-t-0 pt-4 lg:pt-0">
          <div className="flex flex-row lg:flex-col justify-between lg:justify-start items-center lg:items-end">
            <div className="text-lg font-semibold text-gray-900 mb-0 lg:mb-2">
              {formatCurrency(grant.fundsObligatedAmt)}
            </div>
            <div className="flex flex-col lg:items-end space-y-2">
              {grant.expDate && grant.startDate && (
                <div className="text-sm text-gray-600">
                  {Math.ceil((new Date(grant.expDate).getTime() - new Date(grant.startDate).getTime()) / (1000 * 60 * 60 * 24 * 365))} years
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                asChild
                className="text-xs w-full lg:w-auto"
              >
                <a 
                  href={getNSFAwardURL(grant.id)} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center justify-center space-x-1"
                >
                  <span>View Details</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
