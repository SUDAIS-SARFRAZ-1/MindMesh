import React from 'react';
import { Mic, FileText, Trello, Rocket, ArrowRight } from 'lucide-react';

const HowItWorks = () => {
  const steps = [
    {
      id: 1,
      title: "1. Record Meeting",
      description: "Simply record your sprint planning or Daily Standup. MindMesh securely uploads the audio.",
      icon: <Mic size={24} className="text-brand-purple" />,
      color: "bg-brand-lightPurple"
    },
    {
      id: 2,
      title: "2. AI Analysis",
      description: "Our Meeting Agent transcribes audio and extracts key decisions, requirements, and action items.",
      icon: <FileText size={24} className="text-blue-500" />,
      color: "bg-blue-50"
    },
    {
      id: 3,
      title: "3. Generate Plan",
      description: "The Planning Agent converts requirements into fully formatted User Stories with Story Points.",
      icon: <Trello size={24} className="text-orange-500" />, // Using Trello icon as a generic "Board" representation
      color: "bg-orange-50"
    },
    {
      id: 4,
      title: "4. Sync & Execute",
      description: "Review the plan and push it directly to Jira. The Analytics Agent begins tracking velocity.",
      icon: <Rocket size={24} className="text-green-500" />,
      color: "bg-green-50"
    }
  ];

  return (
    <section id="how-it-works" className="py-24 bg-neutral-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-neutral-900 mb-4">
            From Audio to Action in <span className="text-brand-blue">Minutes</span>
          </h2>
          <p className="text-xl text-neutral-500 max-w-2xl mx-auto">
            Stop manually writing tickets. Let MindMesh handle the administrative busywork while you focus on building.
          </p>
        </div>

        {/* Steps Flow */}
        <div className="relative">
          {/* Connecting Line (Hidden on mobile) */}
          <div className="hidden md:block absolute top-12 left-[10%] right-[10%] h-0.5 bg-neutral-200 -z-10"></div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {steps.map((step, index) => (
              <div key={step.id} className="relative flex flex-col items-center text-center group">
                
                {/* Icon Circle */}
                <div className={`w-24 h-24 rounded-full ${step.color} flex items-center justify-center mb-6 shadow-sm border-4 border-white relative z-10 transition-transform group-hover:scale-110`}>
                  {step.icon}
                  
                  {/* Mobile Arrow (Only visible on small screens between steps) */}
                  {index < steps.length - 1 && (
                    <div className="md:hidden absolute -bottom-10 text-neutral-300">
                      <ArrowRight size={24} className="rotate-90" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <h3 className="text-xl font-bold text-neutral-900 mb-2">{step.title}</h3>
                <p className="text-neutral-500 text-sm leading-relaxed max-w-xs">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};

export default HowItWorks;