import React from 'react';
import { Mic, Kanban, LineChart, Sparkles } from 'lucide-react';

const Agents = () => {
  const agents = [
    {
      id: 1,
      name: "Meeting Intelligence Agent",
      role: "The Listener",
      description: "Upload your meeting audio. I extract requirements, action items, and decisions with 99% accuracy using OpenAI Whisper.",
      icon: <Mic size={32} className="text-white" />,
      color: "from-blue-500 to-indigo-600",
      delay: "0"
    },
    {
      id: 2,
      name: "Project Planning Agent",
      role: "The Architect",
      description: "I decompose those requirements into Jira-ready User Stories, estimate Story Points, and assign them to your team automatically.",
      icon: <Kanban size={32} className="text-white" />,
      color: "from-purple-500 to-pink-600",
      delay: "100"
    },
    {
      id: 3,
      name: "Analytics & Risk Agent",
      role: "The Strategist",
      description: "I analyze your team's velocity and warn you about sprint risks before they happen. I keep your project on track.",
      icon: <LineChart size={32} className="text-white" />,
      color: "from-orange-400 to-red-500",
      delay: "200"
    }
  ];

  return (
    <section id="features" className="py-24 bg-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-neutral-900 mb-4">
            Meet Your New <span className="text-brand-purple">AI Project Managers</span>
          </h2>
          <p className="text-xl text-neutral-500 max-w-2xl mx-auto">
            MindMesh isn't just a tool, it's a team of specialized agents working together to automate your workflow.
          </p>
        </div>

        {/* The 3 Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {agents.map((agent) => (
            <div key={agent.id} className="group relative p-8 rounded-2xl bg-neutral-50 border border-neutral-100 hover:border-brand-purple/20 transition-all hover:shadow-xl hover:-translate-y-1">
              
              {/* Floating Icon Bubble */}
              <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${agent.color} flex items-center justify-center mb-6 shadow-lg transform group-hover:scale-110 transition-transform duration-300`}>
                {agent.icon}
              </div>

              {/* Content */}
              <div className="flex items-center gap-2 mb-2">
                 <h3 className="text-xl font-bold text-neutral-900">{agent.name}</h3>
                 <Sparkles size={16} className="text-yellow-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              
              <p className="text-sm font-semibold text-brand-purple mb-4 uppercase tracking-wide">{agent.role}</p>
              <p className="text-neutral-600 leading-relaxed">
                {agent.description}
              </p>

              {/* Hover Glow Effect */}
              <div className={`absolute inset-0 bg-gradient-to-br ${agent.color} opacity-0 group-hover:opacity-5 rounded-2xl transition-opacity duration-300`}></div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default Agents;