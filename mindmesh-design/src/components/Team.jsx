import React from 'react';
import { Linkedin, Github, Mail } from 'lucide-react';

const Team = () => {
  const teamMembers = [
    {
      name: "Sudais",
      role: "Lead Developer & Devops",
      bio: "Driving the core technical vision, Sudais architects the robust backend infrastructure power MindMesh's intelligence.",
      initials: "SM",
      color: "bg-blue-600"
    },
    {
      name: "Hanzala Shahid",
      role: "UI/UX & Quality Assurance",
      bio: "Dedicated to system reliability and clarity, Hanzala ensures MindMesh meets the highest software standards through rigorous quality assurance.",
      initials: "HZ",
      color: "bg-purple-600"
    },
    {
      name: "Sarwar Zafar Bhatti",
      role: "Project Manager & AI Agents",
      bio: "Blending strategic project management with advanced prompt engineering, Sarwar orchestrates the team's agile delivery and develops the specialized AI agents at the heart of the platform.",
      initials: "SZ",
      color: "bg-orange-600"
    }
    
  ];

  return (
    <section id="team" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        
        <h2 className="text-3xl font-bold text-neutral-900 mb-12">Meet the Team</h2>
        
        <div className="flex flex-wrap justify-center gap-8">
          {teamMembers.map((member, idx) => (
            <div key={idx} className="w-full max-w-sm bg-neutral-50 rounded-2xl p-8 border border-neutral-100 hover:shadow-xl hover:-translate-y-1 transition-all group">
              <div className={`w-24 h-24 mx-auto rounded-full ${member.color} flex items-center justify-center text-white text-3xl font-bold mb-6 shadow-lg group-hover:scale-110 transition-transform`}>
                {member.initials}
              </div>
              <h3 className="text-xl font-bold text-neutral-900">{member.name}</h3>
              <p className="text-brand-purple font-medium text-sm mb-4">{member.role}</p>
              <p className="text-neutral-500 text-sm leading-relaxed mb-6">
                {member.bio}
              </p>
              
              {/* Social Links */}
              <div className="flex justify-center gap-4 text-neutral-400">
                <Github size={20} className="hover:text-neutral-900 cursor-pointer transition-colors" />
                <Linkedin size={20} className="hover:text-blue-700 cursor-pointer transition-colors" />
                <Mail size={20} className="hover:text-red-500 cursor-pointer transition-colors" />
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default Team;