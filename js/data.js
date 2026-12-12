/**
 * PowerWatch - Shared Data Layer & LocalStorage Persistence
 * Manages demo data stores for Outages, Maintenance, Billing, Residents, and Notifications.
 */

// Photo assets for outage and maintenance reports
const SAMPLE_PHOTOS = {
    wires: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='%231e293b'/><path d='M30 40 Q 150 180 370 120' stroke='%23f59e0b' stroke-width='6' fill='none'/><path d='M30 70 Q 160 210 370 150' stroke='%23ef4444' stroke-width='5' fill='none'/><circle cx='180' cy='180' r='14' fill='%23ef4444' opacity='0.8'/><polygon points='180,165 195,185 183,185 186,200 171,180 182,180' fill='%23fef08a'/><text x='200' y='270' font-family='sans-serif' font-size='14' fill='%23f8fafc' text-anchor='middle'>⚡ Photo: Frayed 11kV Overhead Cable</text></svg>",
    transformer: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='%230f172a'/><rect x='110' y='80' width='180' height='150' rx='8' fill='%23475569' stroke='%2394a3b8' stroke-width='4'/><rect x='130' y='50' width='25' height='30' fill='%23b45309'/><rect x='185' y='50' width='25' height='30' fill='%23b45309'/><rect x='240' y='50' width='25' height='30' fill='%23b45309'/><path d='M140 180 C 140 210, 160 230, 200 230 C 230 230, 250 210, 250 180' fill='%23334155'/><text x='200' y='275' font-family='sans-serif' font-size='14' fill='%23f8fafc' text-anchor='middle'>🔌 Photo: Distribution Transformer Feeder Box</text></svg>",
    streetlight: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='%23172554'/><rect x='185' y='70' width='16' height='230' fill='%2394a3b8'/><path d='M193 70 Q 230 40 260 65' stroke='%2394a3b8' stroke-width='10' fill='none'/><ellipse cx='265' cy='75' rx='25' ry='12' fill='%23fbbf24' opacity='0.9'/><text x='200' y='275' font-family='sans-serif' font-size='14' fill='%23f8fafc' text-anchor='middle'>💡 Photo: Damaged LED Streetlight Luminaire</text></svg>",
    meter: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='%23334155'/><rect x='110' y='60' width='180' height='180' rx='12' fill='%23f8fafc' stroke='%23102b55' stroke-width='6'/><rect x='135' y='95' width='130' height='50' rx='4' fill='%230f172a'/><text x='200' y='130' font-family='monospace' font-size='22' fill='%23ef4444' text-anchor='middle'>ERR-04</text><circle cx='150' cy='180' r='8' fill='%23ef4444'/><circle cx='200' cy='180' r='8' fill='%2315803d'/><text x='200' y='275' font-family='sans-serif' font-size='14' fill='%23f8fafc' text-anchor='middle'>⏱️ Photo: Burnt Residential Digital Meter</text></svg>",
    other: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='%231e293b'/><circle cx='200' cy='140' r='60' fill='%23f59e0b' opacity='0.2'/><polygon points='200,90 250,180 150,180' fill='%23f59e0b'/><text x='200' y='165' font-family='sans-serif' font-weight='bold' font-size='32' fill='%230f172a' text-anchor='middle'>!</text><text x='200' y='260' font-family='sans-serif' font-size='14' fill='%23f8fafc' text-anchor='middle'>⚠️ Photo: Community Electrical Infrastructure Issue</text></svg>"
};

// Registered Demo User Accounts (emptied for GitHub security)
const DEFAULT_USER_ACCOUNTS = [];

// Seed Outage Complaints (Covering Submitted, In Progress, and Resolved)
const DEFAULT_COMPLAINTS = [
    {
        id: "PW-2026-5120",
        residentName: "Sumanth Rao",
        residentMobile: "9876543210",
        category: "Complete Blackout",
        timeReported: "2026-11-20 20:10",
        address: "4th Cross, Opposite Park, Munnekollal",
        locality: "Munnekollal, Bengaluru",
        priority: "Standard",
        status: "Submitted",
        currentStep: 1, // 1: Submitted, 2: In Progress, 3: Resolved
        photo: SAMPLE_PHOTOS.wires,
        photoName: "blackout_overhead_wire.jpg",
        lineman: "Munnekollal Field Control Team",
        linemanPhone: "+91 98451 22891",
        eta: "Within 60 minutes",
        latestUpdate: "Complaint registered and queued for technical inspection by evening field crew.",
        description: "Entire street plunged into darkness. Streetlights and surrounding homes also have no supply."
    },
    {
        id: "PW-2026-4819",
        residentName: "Sumanth Rao",
        residentMobile: "9876543210",
        category: "Single Phase Failure",
        timeReported: "2026-11-20 18:30",
        address: "Flat 204, Green Garden Layout, 4th Cross, Munnekollal",
        locality: "Munnekollal, Bengaluru",
        priority: "Standard",
        status: "In Progress",
        currentStep: 2,
        photo: SAMPLE_PHOTOS.transformer,
        photoName: "phase_spark_box.jpg",
        lineman: "Ramesh Kumar (Lineman #14)",
        linemanPhone: "+91 98451 22891",
        eta: "Within 35 minutes",
        latestUpdate: "Lineman is replacing the phase fuse on Pole #MKL-104 near Shiva Temple.",
        description: "Half the lights in the house are flickering and AC compressor is not turning on."
    },
    {
        id: "PW-2026-3184",
        residentName: "Ananya Deshmukh",
        residentMobile: "9845012398",
        category: "Complete Blackout",
        timeReported: "2026-11-19 14:15",
        address: "House #52, 6th Main Road, Munnekollal",
        locality: "Munnekollal, Bengaluru",
        priority: "Urgent",
        status: "Resolved",
        currentStep: 3,
        photo: SAMPLE_PHOTOS.wires,
        photoName: "repaired_jumper_line.jpg",
        lineman: "Venkatesh Murthy (Lineman #08)",
        linemanPhone: "+91 94480 33912",
        eta: "Restored",
        latestUpdate: "Transformer jumper wire reconnect completed and power restored to all 18 residences.",
        description: "Entire building lost power suddenly after a loud bang near transformer.",
        feedback: {
            rating: 5,
            category: "Speedy Resolution",
            comment: "Lineman Venkatesh arrived within 25 minutes and transformer jumper was reconnected safely. Very courteous field staff!",
            submittedAt: "19 Nov 2026, 16:00"
        }
    },
    {
        id: "PW-2026-2910",
        residentName: "Karthik Nair",
        residentMobile: "9731298450",
        category: "Low Voltage",
        timeReported: "2026-11-17 19:40",
        address: "Plot 88, Varthur Main Road Junction, Munnekollal",
        locality: "Munnekollal, Bengaluru",
        priority: "Standard",
        status: "Resolved",
        currentStep: 3,
        photo: SAMPLE_PHOTOS.meter,
        photoName: "voltage_meter_low.jpg",
        lineman: "Ramesh Kumar (Lineman #14)",
        linemanPhone: "+91 98451 22891",
        eta: "Restored",
        latestUpdate: "Feeder phase voltage adjusted at Marathahalli Substation.",
        description: "Voltage dropped to 160V, refrigerator and microwave not operating.",
        feedback: {
            rating: 4,
            category: "Clear Communication",
            comment: "Phase voltage restored back to 230V promptly. Good SMS status alerts from the substation.",
            submittedAt: "17 Nov 2026, 21:15"
        }
    }
];

// Seed Maintenance Requests
const DEFAULT_MAINTENANCE = [
    {
        id: "MNT-2026-4402",
        residentName: "Sumanth Rao",
        residentMobile: "9876543210",
        category: "Transformer problem",
        location: "Munnekollal 4th Cross, Near Feeder Pillar #6",
        urgency: "High Priority",
        description: "Oil seepage noticed beneath the distribution transformer tank and continuous loud buzzing vibration.",
        photo: SAMPLE_PHOTOS.transformer,
        photoName: "transformer_oil_leak.jpg",
        submittedDate: "2026-11-20 11:20",
        status: "In Progress", // "Submitted", "In Progress", "Resolved"
        assignedCrew: "Munnekollal Maintenance Sub-Wing #3 (Lead: S. Prakash)",
        crewPhone: "+91 94812 55019",
        statusNote: "Crew dispatched with replacement gasket and cooling oil; site inspection underway."
    },
    {
        id: "MNT-2026-3091",
        residentName: "Ananya Deshmukh",
        residentMobile: "9845012398",
        category: "Damaged wires",
        location: "Opposite Sai Residency, 6th Main Road, Munnekollal",
        urgency: "Critical Hazard",
        description: "Overhead service cable insulation badly frayed after high thunderstorm winds; wire swaying dangerously low.",
        photo: SAMPLE_PHOTOS.wires,
        photoName: "frayed_cable_6thmain.jpg",
        submittedDate: "2026-11-18 16:45",
        status: "Resolved",
        assignedCrew: "Emergency Cable Repair Team (Technician: N. Murthy)",
        crewPhone: "+91 98450 11842",
        statusNote: "Defective 30-meter aerial bundled cable replaced, re-tensioned to standard height, and safety cleared."
    },
    {
        id: "MNT-2026-2184",
        residentName: "Sumanth Rao",
        residentMobile: "9876543210",
        category: "Meter problem",
        location: "Flat 204, Green Garden Layout, 4th Cross",
        urgency: "Standard",
        description: "Digital energy meter display showing erratic segment failure and error code ERR-04.",
        photo: SAMPLE_PHOTOS.meter,
        photoName: "digital_meter_err.jpg",
        submittedDate: "2026-11-14 09:30",
        status: "Resolved",
        assignedCrew: "Meter Testing & Calibration Unit (Engineer: K. Raghavan)",
        crewPhone: "+91 94481 99201",
        statusNote: "Faulty optical unit replaced; meter recalibrated and new security seal applied (Seal #BES-8849)."
    },
    {
        id: "MNT-2026-1480",
        residentName: "Rahul Sharma",
        residentMobile: "9845123901",
        category: "Streetlight problem",
        location: "Munnekollal Main Road, Near Bus Stop",
        urgency: "Standard",
        description: "Streetlight pole #8 LED luminaire blinking rapidly throughout the night, causing dark corridor on pavement.",
        photo: SAMPLE_PHOTOS.streetlight,
        photoName: "streetlight_blinking.jpg",
        submittedDate: "2026-11-10 18:00",
        status: "Resolved",
        assignedCrew: "BBMP-BESCOM Streetlighting Unit #2",
        crewPhone: "+91 94808 33119",
        statusNote: "LED driver replaced and automatic dusk-to-dawn timer control recalibrated."
    }
];

// Seed Electricity Bills
const DEFAULT_BILLS = {
    current: {
        billNo: "BL-2026-11-8841",
        month: "November 2026",
        billingPeriod: "01 Oct 2026 – 31 Oct 2026",
        billDate: "05 Nov 2026",
        dueDate: "28 Nov 2026",
        consumerId: "PW-RES-4819",
        accountId: "0349811208",
        rrNo: "E4-MKL-1980",
        meterNo: "MKL-7729-D",
        tariff: "LT-2(a) Domestic",
        sanctionedLoad: "3.00 kW",
        prevReading: 3420,
        currReading: 3645,
        unitsConsumed: 225,
        fixedCharges: 150.00,
        energyCharges: 1307.50,
        fppcaCharges: 68.50,
        tax: 119.00,
        rebate: 60.00,
        totalAmount: 1585.00,
        amountAfterDue: 1630.00,
        status: "Pending", // "Pending" or "Paid"
        paidDate: null,
        txnId: null,
        paymentMode: null
    },
    history: [
        {
            billNo: "BL-2026-10-7421",
            month: "October 2026",
            billingPeriod: "01 Sep 2026 – 30 Sep 2026",
            unitsConsumed: 240,
            amount: 1690.00,
            dueDate: "28 Oct 2026",
            paidDate: "21 Oct 2026",
            status: "Paid",
            paymentMode: "UPI (Google Pay)",
            txnId: "TXN-BESCOM-8839121"
        },
        {
            billNo: "BL-2026-09-6109",
            month: "September 2026",
            billingPeriod: "01 Aug 2026 – 31 Aug 2026",
            unitsConsumed: 265,
            amount: 1875.00,
            dueDate: "28 Sep 2026",
            paidDate: "24 Sep 2026",
            status: "Paid",
            paymentMode: "Net Banking (SBI)",
            txnId: "TXN-BESCOM-7719204"
        },
        {
            billNo: "BL-2026-08-4820",
            month: "August 2026",
            billingPeriod: "01 Jul 2026 – 31 Jul 2026",
            unitsConsumed: 290,
            amount: 2050.00,
            dueDate: "28 Aug 2026",
            paidDate: "18 Aug 2026",
            status: "Paid",
            paymentMode: "Auto-Debit",
            txnId: "TXN-BESCOM-6628109"
        },
        {
            billNo: "BL-2026-07-3312",
            month: "July 2026",
            billingPeriod: "01 Jun 2026 – 30 Jun 2026",
            unitsConsumed: 255,
            amount: 1790.00,
            dueDate: "28 Jul 2026",
            paidDate: "22 Jul 2026",
            status: "Paid",
            paymentMode: "UPI (PhonePe)",
            txnId: "TXN-BESCOM-5519802"
        },
        {
            billNo: "BL-2026-06-2187",
            month: "June 2026",
            billingPeriod: "01 May 2026 – 31 May 2026",
            unitsConsumed: 230,
            amount: 1610.00,
            dueDate: "28 Jun 2026",
            paidDate: "19 Jun 2026",
            status: "Paid",
            paymentMode: "UPI (Paytm)",
            txnId: "TXN-BESCOM-4410982"
        },
        {
            billNo: "BL-2026-05-1043",
            month: "May 2026",
            billingPeriod: "01 Apr 2026 – 30 Apr 2026",
            unitsConsumed: 210,
            amount: 1470.00,
            dueDate: "28 May 2026",
            paidDate: "15 May 2026",
            status: "Paid",
            paymentMode: "Debit Card",
            txnId: "TXN-BESCOM-3309187"
        }
    ]
};

// Seed Outage History
const DEFAULT_HISTORY = [
    {
        id: "PW-2026-3184",
        date: "19 Nov 2026, 14:15",
        category: "Complete Blackout",
        location: "6th Main Road, Munnekollal",
        duration: "1 hr 20 mins",
        cause: "Jumper wire burnout on local distribution transformer.",
        status: "Resolved"
    },
    {
        id: "PW-2026-2890",
        date: "14 Nov 2026, 10:00",
        category: "Scheduled Maintenance",
        location: "Munnekollal Ward 85 Feeder #2",
        duration: "2 hrs 45 mins",
        cause: "Pre-monsoon tree trimming and insulator replacement.",
        status: "Resolved"
    },
    {
        id: "PW-2026-1945",
        date: "02 Nov 2026, 19:10",
        category: "Low Voltage",
        location: "Sai Residency & 4th Cross",
        duration: "1 hr 40 mins",
        cause: "Substation tap changer voltage recalibration.",
        status: "Resolved"
    },
    {
        id: "PW-2026-1022",
        date: "23 Oct 2026, 16:30",
        category: "Transformer Sparking",
        location: "Varthur Main Rd Junction",
        duration: "3 hrs 10 mins",
        cause: "Blown HG fuse due to sudden industrial load fluctuation.",
        status: "Resolved"
    }
];

// Seed Notifications
const DEFAULT_NOTIFICATIONS = [
    {
        id: 1,
        icon: "⚡",
        title: "Live Update on Complaint #PW-2026-4819",
        message: "Lineman Ramesh Kumar (+91 98451 22891) has arrived at the pole location near Munnekollal 4th Cross.",
        time: "15 minutes ago",
        unread: true
    },
    {
        id: 2,
        icon: "📢",
        title: "BESCOM Scheduled Maintenance Alert",
        message: "Scheduled feeder maintenance on Friday, 22 Nov 2026 between 10:00 AM and 01:00 PM for Munnekollal Sector 4.",
        time: "3 hours ago",
        unread: true
    },
    {
        id: 3,
        icon: "✅",
        title: "Ticket #PW-2026-3184 Resolved",
        message: "Power was restored successfully to 6th Main Road. Service closed.",
        time: "Yesterday, 15:40",
        unread: false
    }
];

// Seed Registered Residents
const DEFAULT_RESIDENTS = [
    {
        id: "PW-RES-4819",
        name: "Sumanth Rao",
        mobile: "9876543210",
        address: "Flat 204, Green Garden Layout, 4th Cross",
        locality: "Munnekollal, Ward 85",
        meterNo: "MKL-7729-D",
        load: "3.00 kW",
        registeredDate: "15 Oct 2026",
        status: "Active"
    },
    {
        id: "PW-RES-3820",
        name: "Ananya Deshmukh",
        mobile: "9845012398",
        address: "House #52, 6th Main Road",
        locality: "Munnekollal, Ward 85",
        meterNo: "MKL-4418-A",
        load: "4.00 kW",
        registeredDate: "22 Oct 2026",
        status: "Active"
    },
    {
        id: "PW-RES-2104",
        name: "Karthik Nair",
        mobile: "9731298450",
        address: "Plot 88, Varthur Main Road Junction",
        locality: "Munnekollal, Ward 85",
        meterNo: "MKL-9012-C",
        load: "2.50 kW",
        registeredDate: "01 Nov 2026",
        status: "Active"
    },
    {
        id: "PW-RES-1049",
        name: "Meera Venkatesh",
        mobile: "9480812345",
        address: "Villa 12, Shiva Temple Layout",
        locality: "Munnekollal, Ward 85",
        meterNo: "MKL-3319-E",
        load: "5.00 kW",
        registeredDate: "08 Nov 2026",
        status: "Active"
    }
];

// Seed Recent Activity
const DEFAULT_RECENT_ACTIVITY = [
    {
        id: "act-1",
        title: "Complaint #PW-2026-4819 status updated to In Progress",
        desc: "Lineman Ramesh Kumar assigned for pole repair at Munnekollal 4th Cross.",
        type: "complaint",
        targetId: "PW-2026-4819",
        status: "In Progress",
        time: "15 mins ago"
    },
    {
        id: "act-2",
        title: "Maintenance Request #MNT-2026-4402 Logged",
        desc: "Transformer problem reported at Feeder Pillar #6.",
        type: "maintenance",
        targetId: "MNT-2026-4402",
        status: "In Progress",
        time: "2 hours ago"
    },
    {
        id: "act-3",
        title: "Outage #PW-2026-3184 Marked as Resolved",
        desc: "Power restored to all 18 residences on 6th Main Road.",
        type: "complaint",
        targetId: "PW-2026-3184",
        status: "Resolved",
        time: "Yesterday"
    },
    {
        id: "act-4",
        title: "October Electricity Bill Paid (₹1,690.00)",
        desc: "Payment settled via UPI (Google Pay).",
        type: "bill",
        targetId: "current",
        status: "Paid",
        time: "21 Oct 2026"
    }
];

// ==========================================
// LIVE OUTAGE MAP ZONES (Munnekollal & Marathahalli)
// ==========================================

const DEFAULT_MAP_ZONES = [
    {
        id: "zone-1",
        name: "Munnekollal Main Road & 4th Cross",
        area: "Munnekollal",
        feeder: "Feeder #1 (11kV)",
        status: "Normal", // "Normal", "Outage", "Maintenance", "Restored"
        affectedHouses: 0,
        voltage: "232 V",
        estRestoration: "Operational",
        lineman: "Ramesh Kumar (#14)",
        coordinates: { x: 38, y: 38 },
        details: "Feeder #1 operating normally. Full 3-phase supply stabilized with zero interruptions."
    },
    {
        id: "zone-2",
        name: "Green Garden Layout & Park View",
        area: "Munnekollal",
        feeder: "Feeder #2 (11kV)",
        status: "Outage",
        affectedHouses: 42,
        voltage: "0 V (Phase Tripped)",
        estRestoration: "Within 25 mins",
        lineman: "Ramesh Kumar (#14)",
        coordinates: { x: 50, y: 30 },
        details: "Single phase fuse replacement underway on Pole #MKL-104 near Shiva Temple."
    },
    {
        id: "zone-3",
        name: "Varthur Road Junction Sector",
        area: "Munnekollal",
        feeder: "Feeder #3 (11kV)",
        status: "Maintenance",
        affectedHouses: 18,
        voltage: "Isolated for safety",
        estRestoration: "01:00 PM (Scheduled)",
        lineman: "Sub-Wing #3 Crew",
        coordinates: { x: 68, y: 52 },
        details: "Pre-monsoon tree trimming and aerial bunched cable tensioning in progress."
    },
    {
        id: "zone-4",
        name: "Shiva Temple Extension & 6th Main",
        area: "Munnekollal",
        feeder: "Feeder #2 (11kV)",
        status: "Restored",
        affectedHouses: 0,
        voltage: "228 V",
        estRestoration: "Restored at 15:35",
        lineman: "Venkatesh Murthy (#08)",
        coordinates: { x: 28, y: 60 },
        details: "Transformer jumper reconnect completed. All 18 residences energized and verified."
    },
    {
        id: "zone-5",
        name: "Marathahalli Bridge & Outer Ring Rd",
        area: "Marathahalli",
        feeder: "Marathahalli Substation F-4",
        status: "Normal",
        affectedHouses: 0,
        voltage: "234 V",
        estRestoration: "Operational",
        lineman: "Ring Road Patrol Unit",
        coordinates: { x: 75, y: 24 },
        details: "Underground ring main unit energized; zero active customer complaints."
    },
    {
        id: "zone-6",
        name: "AECS Layout (Near Marathahalli)",
        area: "Marathahalli",
        feeder: "Marathahalli Substation F-6",
        status: "Normal",
        affectedHouses: 0,
        voltage: "230 V",
        estRestoration: "Operational",
        lineman: "AECS Maintenance Wing",
        coordinates: { x: 82, y: 46 },
        details: "Substation automated sectionalizer operating stably; all commercial and domestic loads normal."
    },
    {
        id: "zone-7",
        name: "Spice Garden & Silver Springs",
        area: "Munnekollal / Marathahalli",
        feeder: "Feeder #5 (11kV)",
        status: "Outage",
        affectedHouses: 28,
        voltage: "160 V (Low)",
        estRestoration: "Within 45 mins",
        lineman: "Emergency Response Crew #2",
        coordinates: { x: 55, y: 72 },
        details: "Low voltage investigation at distribution transformer tap changer."
    }
];

// ==========================================
// POWER SAVING & EFFICIENCY DATA
// ==========================================
const DEFAULT_POWER_SAVING = {
    summary: {
        currentMonth: 225,
        prevMonth: 240,
        savedUnits: 15,
        percentReduction: 6.25,
        monthlyCost: 1585.00,
        avgRatePerUnit: 7.04,
        targetUnits: 200,
        potentialSavings: 176.00,
        dailyAvg: 7.5,
        efficiencyGrade: "A- (High Efficiency)"
    },
    tips: [
        {
            id: "tip-1",
            category: "AC & Cooling",
            icon: "❄️",
            title: "Set Air Conditioner to 24°C–26°C",
            impact: "Saves ~6% energy per °C",
            monthlySavingUnits: 36,
            monthlySavingRupees: 252,
            desc: "Setting AC to 24°C instead of 18°C lowers compressor workload significantly. Every degree increase saves approximately 6% of cooling electricity.",
            practicalSteps: "Use the AC sleep timer at night and combine with a ceiling fan at low speed for uniform air circulation."
        },
        {
            id: "tip-2",
            category: "Fans & Lighting",
            icon: "🌀",
            title: "Upgrade to 28W BLDC Ceiling Fans",
            impact: "Up to 65% power reduction",
            monthlySavingUnits: 25,
            monthlySavingRupees: 175,
            desc: "Conventional induction motor fans draw 75W–80W, whereas 5-star BLDC fans draw only 28W at top speed while delivering superior air delivery.",
            practicalSteps: "Replace high-usage living room and bedroom fans with BLDC models to save ₹150–₹200 per fan every month."
        },
        {
            id: "tip-3",
            category: "Water Heating",
            icon: "🚿",
            title: "Geyser 15-Minute Timer & 50°C Setting",
            impact: "Saves 20–30% water heating units",
            monthlySavingUnits: 30,
            monthlySavingRupees: 210,
            desc: "Leaving storage geysers turned ON causes continuous thermostat cycling and standby reheat loss. Setting thermostat to 50°C prevents scalding and mineral scaling.",
            practicalSteps: "Turn geyser ON 15 minutes before bathing and switch it completely OFF right after bucket filling."
        },
        {
            id: "tip-4",
            category: "Lighting",
            icon: "💡",
            title: "Adopt 100% 9W LED Luminaires",
            impact: "85% energy cut vs incandescent",
            monthlySavingUnits: 20,
            monthlySavingRupees: 140,
            desc: "A 9W LED produces the same 800+ lumens as a 60W tungsten bulb while lasting 25,000 hours and generating negligible heat.",
            practicalSteps: "Keep bulb diffusers clean of dust and maximize natural daylight until 5:30 PM in Bengaluru weather."
        },
        {
            id: "tip-5",
            category: "Standby / Vampire Loads",
            icon: "🔌",
            title: "Eliminate Idle Standby Power",
            impact: "Saves 5–10% on domestic monthly bills",
            monthlySavingUnits: 18,
            monthlySavingRupees: 126,
            desc: "Televisions, set-top boxes, gaming consoles, microwaves, and phone chargers consume 'vampire power' even when on remote standby.",
            practicalSteps: "Turn off the wall socket switch for entertainment setups and laptop adapters when going to sleep or leaving home."
        },
        {
            id: "tip-6",
            category: "Kitchen & Refrigeration",
            icon: "🧊",
            title: "Refrigerator Coil Air Clearance & Defrosting",
            impact: "Improves cooling efficiency by 15%",
            monthlySavingUnits: 15,
            monthlySavingRupees: 105,
            desc: "Ensure at least 2 inches of space between refrigerator condenser coils and the kitchen wall. Avoid placing hot cooked meals inside.",
            practicalSteps: "Defrost manual freezers before ice thickness exceeds 5mm, and inspect magnetic door gasket seals with a paper slip test."
        }
    ],
    habits: [
        { id: "h1", text: "Maintain AC thermostat at 24°C or above", saving: 85, checked: true },
        { id: "h2", text: "Switch off geyser switch immediately after filling water", saving: 70, checked: true },
        { id: "h3", text: "Turn off TV and set-top box directly from wall switch", saving: 45, checked: false },
        { id: "h4", text: "Utilize natural sunlight in living rooms until 5:30 PM", saving: 35, checked: true },
        { id: "h5", text: "Clean AC and fan blades fortnightly to reduce drag", saving: 30, checked: false }
    ],
    appliancePresets: [
        { name: "1.5 Ton Split AC (18°C vs 24°C)", watts: 500, defaultHours: 4, label: "AC Cooling Optimization" },
        { name: "25L Storage Geyser (Idle Standby Reduction)", watts: 2000, defaultHours: 0.5, label: "Geyser Timer Saving" },
        { name: "3x Conventional Fans to BLDC (75W -> 28W)", watts: 141, defaultHours: 8, label: "BLDC Fan Upgrade" },
        { name: "5x 60W Bulbs Replaced with 9W LEDs", watts: 255, defaultHours: 4, label: "LED Lighting Switch" },
        { name: "Entertainment & Charger Standby Kill", watts: 60, defaultHours: 12, label: "Vampire Power Shutdown" }
    ]
};

// Data Initialization Function
function initPowerWatchData() {
    if (!localStorage.getItem("pw_user_accounts")) {
        localStorage.setItem("pw_user_accounts", JSON.stringify(DEFAULT_USER_ACCOUNTS));
    }
    if (!localStorage.getItem("pw_complaints")) {
        localStorage.setItem("pw_complaints", JSON.stringify(DEFAULT_COMPLAINTS));
    } else {
        // Ensure sample feedback is present if not already added
        const existing = JSON.parse(localStorage.getItem("pw_complaints"));
        let modified = false;
        existing.forEach(c => {
            if (c.id === "PW-2026-3184" && !c.feedback) {
                c.feedback = {
                    rating: 5,
                    category: "Speedy Resolution",
                    comment: "Lineman Venkatesh arrived within 25 minutes and transformer jumper was reconnected safely. Very courteous field staff!",
                    submittedAt: "19 Nov 2026, 16:00"
                };
                modified = true;
            }
            if (c.id === "PW-2026-2910" && !c.feedback) {
                c.feedback = {
                    rating: 4,
                    category: "Clear Communication",
                    comment: "Phase voltage restored back to 230V promptly. Good SMS status alerts from the substation.",
                    submittedAt: "17 Nov 2026, 21:15"
                };
                modified = true;
            }
        });
        if (modified) localStorage.setItem("pw_complaints", JSON.stringify(existing));
    }
    if (!localStorage.getItem("pw_maintenance")) {
        localStorage.setItem("pw_maintenance", JSON.stringify(DEFAULT_MAINTENANCE));
    }
    if (!localStorage.getItem("pw_bills")) {
        localStorage.setItem("pw_bills", JSON.stringify(DEFAULT_BILLS));
    }
    if (!localStorage.getItem("pw_history")) {
        localStorage.setItem("pw_history", JSON.stringify(DEFAULT_HISTORY));
    }
    if (!localStorage.getItem("pw_notifications")) {
        localStorage.setItem("pw_notifications", JSON.stringify(DEFAULT_NOTIFICATIONS));
    }
    if (!localStorage.getItem("pw_residents")) {
        localStorage.setItem("pw_residents", JSON.stringify(DEFAULT_RESIDENTS));
    }
    if (!localStorage.getItem("pw_recent_activity")) {
        localStorage.setItem("pw_recent_activity", JSON.stringify(DEFAULT_RECENT_ACTIVITY));
    }
    if (!localStorage.getItem("pw_map_zones")) {
        localStorage.setItem("pw_map_zones", JSON.stringify(DEFAULT_MAP_ZONES));
    }
    if (!localStorage.getItem("pw_power_saving")) {
        localStorage.setItem("pw_power_saving", JSON.stringify(DEFAULT_POWER_SAVING));
    }
}
// Getters & Setters with Safe Fallbacks
function getUserAccounts() {
    try {
        const val = localStorage.getItem("pw_user_accounts");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_USER_ACCOUNTS;
    } catch (e) {
        return DEFAULT_USER_ACCOUNTS;
    }
}

function saveUserAccounts(arr) {
    localStorage.setItem("pw_user_accounts", JSON.stringify(arr || []));
}

function getComplaints() {
    try {
        const val = localStorage.getItem("pw_complaints");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_COMPLAINTS;
    } catch (e) {
        return DEFAULT_COMPLAINTS;
    }
}

function saveComplaints(arr) {
    const list = arr || [];
    localStorage.setItem("pw_complaints", JSON.stringify(list));
    fsSyncArray("complaints", list, "id");
}

function getMaintenance() {
    try {
        const val = localStorage.getItem("pw_maintenance");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_MAINTENANCE;
    } catch (e) {
        return DEFAULT_MAINTENANCE;
    }
}

function saveMaintenance(arr) {
    const list = arr || [];
    localStorage.setItem("pw_maintenance", JSON.stringify(list));
    fsSyncArray("maintenance", list, "id");
}

function getBills() {
    try {
        const val = localStorage.getItem("pw_bills");
        const parsed = val ? JSON.parse(val) : null;
        if (parsed && typeof parsed === "object" && parsed.current) {
            return parsed;
        }
        return DEFAULT_BILLS;
    } catch (e) {
        return DEFAULT_BILLS;
    }
}

function saveBills(obj) {
    const data = obj || DEFAULT_BILLS;
    localStorage.setItem("pw_bills", JSON.stringify(data));
    fsSaveDoc("bills", "current_account", data);
}

function getResidents() {
    try {
        const val = localStorage.getItem("pw_residents");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_RESIDENTS;
    } catch (e) {
        return DEFAULT_RESIDENTS;
    }
}

function saveResidents(arr) {
    const list = arr || [];
    localStorage.setItem("pw_residents", JSON.stringify(list));
    fsSyncArray("residents", list, "id");
}

function getHistory() {
    try {
        const val = localStorage.getItem("pw_history");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_HISTORY;
    } catch (e) {
        return DEFAULT_HISTORY;
    }
}

function saveHistory(arr) {
    const list = arr || [];
    localStorage.setItem("pw_history", JSON.stringify(list));
}

function getNotifications() {
    try {
        const val = localStorage.getItem("pw_notifications");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_NOTIFICATIONS;
    } catch (e) {
        return DEFAULT_NOTIFICATIONS;
    }
}

function saveNotifications(arr) {
    const list = arr || [];
    localStorage.setItem("pw_notifications", JSON.stringify(list));
}

function getRecentActivity() {
    try {
        const val = localStorage.getItem("pw_recent_activity");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_RECENT_ACTIVITY;
    } catch (e) {
        return DEFAULT_RECENT_ACTIVITY;
    }
}

function saveRecentActivity(arr) {
    const list = arr || [];
    localStorage.setItem("pw_recent_activity", JSON.stringify(list));
}

function getMapZones() {
    try {
        const val = localStorage.getItem("pw_map_zones");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_MAP_ZONES;
    } catch (e) {
        return DEFAULT_MAP_ZONES;
    }
}

function saveMapZones(arr) {
    const list = arr || [];
    localStorage.setItem("pw_map_zones", JSON.stringify(list));
    fsSyncArray("map_zones", list, "id");
}

function getPowerSavingData() {
    try {
        const val = localStorage.getItem("pw_power_saving");
        const parsed = val ? JSON.parse(val) : null;
        return parsed && typeof parsed === "object" ? parsed : DEFAULT_POWER_SAVING;
    } catch (e) {
        return DEFAULT_POWER_SAVING;
    }
}

function savePowerSavingData(obj) {
    localStorage.setItem("pw_power_saving", JSON.stringify(obj || DEFAULT_POWER_SAVING));
}

function getSupportRequests() {
    try {
        const val = localStorage.getItem("pw_support_requests");
        const parsed = val ? JSON.parse(val) : null;
        return Array.isArray(parsed) ? parsed : DEFAULT_SUPPORT_REQUESTS;
    } catch (e) {
        return DEFAULT_SUPPORT_REQUESTS;
    }
}

function saveSupportRequests(requests) {
    const list = requests || [];
    localStorage.setItem("pw_support_requests", JSON.stringify(list));
    fsSyncArray("support_requests", list, "id");
}

function escapeHTML(value) {
    const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    };
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => entities[character]);
}

// Save Resident Feedback for a Resolved Complaint
function saveComplaintFeedback(complaintId, rating, category, comment) {
    const complaints = getComplaints();
    const c = complaints.find(item => item.id === complaintId);
    if (!c) return false;

    const feedbackObj = {
        rating: Number(rating) || 5,
        category: category || "Speedy Resolution",
        comment: comment ? comment.trim() : "Service completed satisfactorily.",
        submittedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ", " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    c.feedback = feedbackObj;
    saveComplaints(complaints);

    // Also update history record if matched
    const historyList = getHistory();
    const h = historyList.find(item => item.id === complaintId);
    if (h) {
        h.feedback = feedbackObj;
        saveHistory(historyList);
    }

    logRecentActivity(
        `Feedback Received for Ticket #${complaintId}`,
        `Rated ${feedbackObj.rating}★ (${feedbackObj.category}) by resident.`,
        "complaint",
        complaintId,
        "Resolved"
    );

    broadcastNotification(
        `⭐ Service Feedback Recorded (${complaintId})`,
        `Resident rated resolution ${feedbackObj.rating} out of 5 stars: "${feedbackObj.comment}"`,
        "⭐"
    );

    return true;
}

// Log a recent activity item
function logRecentActivity(title, desc, type, targetId, status) {
    const list = getRecentActivity();
    list.unshift({
        id: "act-" + Date.now(),
        title: title,
        desc: desc,
        type: type || "complaint",
        targetId: targetId || null,
        status: status || "Submitted",
        time: "Just now"
    });
    if (list.length > 12) list.pop();
    saveRecentActivity(list);
}

// Admin / Shared Helper: Broadcast Notification to All Residents
function broadcastNotification(title, message, icon) {
    const list = getNotifications();
    list.unshift({
        id: Date.now(),
        icon: icon || "📢",
        title: title,
        message: message,
        time: "Just now",
        unread: true
    });
    saveNotifications(list);
}

// Global Toast Display Helper
function showPowerWatchToast(message) {
    const toast = document.getElementById("toast-notification");
    const msgElem = document.getElementById("toast-message");
    if (toast && msgElem) {
        msgElem.innerText = message;
        toast.style.display = "flex";
        setTimeout(() => {
            toast.style.display = "none";
        }, 3500);
    }
}

// ==========================================
// CLOUD FIRESTORE REAL-TIME SYNC LAYER
// ==========================================
let _isSyncingFromFirestore = false;
let _firestoreListenersStarted = false;

function fsCanSync() {
    return (
        !_isSyncingFromFirestore &&
        typeof isFirebaseConfigured === "function" &&
        isFirebaseConfigured() &&
        typeof firestoreDb !== "undefined" &&
        firestoreDb !== null
    );
}

function fsSaveDoc(collectionName, docId, data) {
    if (!fsCanSync() || !docId) return;
    try {
        firestoreDb.collection(collectionName).doc(String(docId)).set(
            Object.assign({}, data, { _updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
            { merge: true }
        ).catch(err => console.warn(`[PowerWatch] Firestore write failed (${collectionName}/${docId}):`, err));
    } catch (e) {
        console.warn("[PowerWatch] fsSaveDoc error:", e);
    }
}

function fsSyncArray(collectionName, arr, idField) {
    if (!fsCanSync() || !Array.isArray(arr)) return;
    try {
        const batch = firestoreDb.batch();
        arr.forEach((item, index) => {
            if (!item) return;
            const docId = String(item[idField] || ("item-" + index));
            const ref = firestoreDb.collection(collectionName).doc(docId);
            batch.set(ref, Object.assign({}, item, {
                _sortOrder: index,
                _updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }), { merge: true });
        });
        batch.commit().catch(err => console.warn(`[PowerWatch] Firestore batch sync failed (${collectionName}):`, err));
    } catch (e) {
        console.warn("[PowerWatch] fsSyncArray error:", e);
    }
}

async function seedFirestoreIfEmpty() {
    if (typeof isFirebaseConfigured !== "function" || !isFirebaseConfigured() || !firestoreDb) return;
    try {
        const collections = [
            { name: "complaints", data: DEFAULT_COMPLAINTS, idField: "id" },
            { name: "maintenance", data: DEFAULT_MAINTENANCE, idField: "id" },
            { name: "residents", data: DEFAULT_RESIDENTS, idField: "id" },
            { name: "map_zones", data: DEFAULT_MAP_ZONES, idField: "id" }
        ];
        for (const col of collections) {
            const snap = await firestoreDb.collection(col.name).limit(1).get();
            if (snap.empty && Array.isArray(col.data) && col.data.length) {
                const batch = firestoreDb.batch();
                col.data.forEach((item, idx) => {
                    const ref = firestoreDb.collection(col.name).doc(String(item[col.idField]));
                    batch.set(ref, Object.assign({}, item, { _sortOrder: idx }));
                });
                await batch.commit();
            }
        }
        const billSnap = await firestoreDb.collection("bills").doc("current_account").get();
        if (!billSnap.exists) {
            await firestoreDb.collection("bills").doc("current_account").set(DEFAULT_BILLS);
        }
    } catch (err) {
        console.warn("[PowerWatch] Firestore initial seed check skipped/failed:", err);
    }
}

function startFirestoreRealtimeSync(onUpdateCallback) {
    if (_firestoreListenersStarted) return;
    if (typeof isFirebaseConfigured !== "function" || !isFirebaseConfigured() || !firestoreDb) return;

    _firestoreListenersStarted = true;
    seedFirestoreIfEmpty();

    const arrayCollections = [
        { name: "complaints", lsKey: "pw_complaints" },
        { name: "maintenance", lsKey: "pw_maintenance" },
        { name: "residents", lsKey: "pw_residents" },
        { name: "history", lsKey: "pw_history" },
        { name: "notifications", lsKey: "pw_notifications" },
        { name: "recent_activity", lsKey: "pw_recent_activity" },
        { name: "map_zones", lsKey: "pw_map_zones" },
        { name: "support_requests", lsKey: "pw_support_requests" }
    ];

    arrayCollections.forEach(col => {
        firestoreDb.collection(col.name).onSnapshot(snapshot => {
            if (snapshot.empty) return;
            const docs = snapshot.docs.map(d => {
                const data = d.data();
                delete data._updatedAt;
                return data;
            });
            docs.sort((a, b) => (a._sortOrder ?? 999) - (b._sortOrder ?? 999));
            _isSyncingFromFirestore = true;
            try {
                localStorage.setItem(col.lsKey, JSON.stringify(docs));
                if (typeof onUpdateCallback === "function") onUpdateCallback(col.name);
            } finally {
                _isSyncingFromFirestore = false;
            }
        }, err => console.warn(`[PowerWatch] Listener error (${col.name}):`, err));
    });

    firestoreDb.collection("bills").doc("current_account").onSnapshot(doc => {
        if (!doc.exists) return;
        const data = doc.data();
        delete data._updatedAt;
        _isSyncingFromFirestore = true;
        try {
            localStorage.setItem("pw_bills", JSON.stringify(data));
            if (typeof onUpdateCallback === "function") onUpdateCallback("bills");
        } finally {
            _isSyncingFromFirestore = false;
        }
    }, err => console.warn("[PowerWatch] Listener error (bills):", err));
}

// Auto-run initialization
initPowerWatchData();

const SUPPORT_REQUEST_CATEGORIES = [
    "Login Problem",
    "Complaint Status",
    "Electricity Bill",
    "Power Saving",
    "Other"
];
const SUPPORT_REQUEST_STATUSES = ["Submitted", "In Progress", "Resolved", "Closed"];

const powerWatchData = {
    complaints: [],
    maintenance: [],
    bills: { current: null, history: [] },
    residents: [],
    notifications: [],
    recentActivity: [],
    mapZones: [],
    supportRequests: []
};

let powerWatchDataRole = null;
let powerWatchRealtimeChannel = null;
let powerWatchRefreshTimer = null;

function initPowerWatchData() {
    if (!localStorage.getItem("pw_power_saving")) {
        localStorage.setItem("pw_power_saving", JSON.stringify(DEFAULT_POWER_SAVING));
    }
}

function requireSupabaseClient() {
    if (typeof supabaseClient === "undefined") {
        throw new Error("Supabase is not configured.");
    }
    return supabaseClient;
}

function formatPowerWatchDate(value, options) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString(undefined, options || {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

async function getPrivatePhotoUrl(path) {
    if (!path) return "";
    const client = requireSupabaseClient();
    const { data, error } = await client.storage
        .from("powerwatch-attachments")
        .createSignedUrl(path, 3600);
    if (error) {
        console.error("[PowerWatch] Unable to create a private photo URL:", error);
        return "";
    }
    return data.signedUrl;
}

async function loadPowerWatchData(role) {
    const client = requireSupabaseClient();
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error("Please sign in before loading PowerWatch records.");

    const queries = [
        client.from("outage_reports")
            .select("*, residents!outage_reports_resident_id_fkey(name,mobile,consumer_id)")
            .order("created_at", { ascending: false }),
        client.from("maintenance_requests")
            .select("*, residents!maintenance_requests_resident_id_fkey(name,mobile,consumer_id)")
            .order("created_at", { ascending: false }),
        client.from("bills")
            .select("*, residents!bills_resident_id_fkey(name,consumer_id)")
            .order("created_at", { ascending: false }),
        client.from("feedback").select("*").order("created_at", { ascending: false }),
        client.from("notifications").select("*").order("created_at", { ascending: false }),
        client.from("support_requests").select("*").order("created_at", { ascending: false }),
        client.from("map_zones").select("*").order("area").order("name"),
        client.from("recent_activity").select("*").order("created_at", { ascending: false }).limit(50),
        client.from("residents").select("*").order("name")
    ];

    const results = await Promise.all(queries);
    const tableNames = [
        "outage reports", "maintenance requests", "bills", "feedback",
        "notifications", "support requests", "map zones", "recent activity",
        "resident profiles"
    ];
    results.forEach((result, index) => {
        if (result.error) {
            throw new Error(`Unable to load ${tableNames[index]}: ${result.error.message}`);
        }
    });

    const [outages, maintenance, bills, feedback, notifications, support, zones, activity, residents] =
        results.map(result => result.data || []);

    const mappedComplaints = await Promise.all(outages.map(async row => ({
        dbId: row.id,
        id: row.ticket_id,
        residentId: row.resident_id,
        residentName: row.residents && row.residents.name || "Resident",
        residentMobile: row.residents && row.residents.mobile || "",
        consumerId: row.residents && row.residents.consumer_id || "",
        category: row.cause || "Outage",
        timeReported: formatPowerWatchDate(row.created_at, {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        }),
        address: row.address || "",
        locality: row.locality || "",
        priority: row.priority || "Standard",
        status: row.status || "Submitted",
        currentStep: row.status === "Resolved" ? 3 : row.status === "In Progress" ? 2 : 1,
        photo: await getPrivatePhotoUrl(row.photo_path),
        photoPath: row.photo_path,
        photoName: row.photo_path ? row.photo_path.split("/").pop() : "",
        lineman: row.lineman || "",
        linemanPhone: row.lineman_phone || "",
        eta: row.eta || "",
        latestUpdate: row.latest_update || "",
        description: row.description || "",
        updatedAt: row.updated_at
    })));

    const complaintsByDbId = new Map(mappedComplaints.map(item => [String(item.dbId), item]));
    feedback.forEach(row => {
        const complaint = complaintsByDbId.get(String(row.outage_report_id));
        if (complaint) {
            complaint.feedback = {
                rating: row.rating,
                category: row.category || "Resident Feedback",
                comment: row.comments || "",
                submittedAt: formatPowerWatchDate(row.created_at, {
                    day: "2-digit", month: "short", year: "numeric",
                    hour: "2-digit", minute: "2-digit"
                })
            };
        }
    });

    const mappedMaintenance = await Promise.all(maintenance.map(async row => ({
        dbId: row.id,
        id: row.ticket_id,
        residentId: row.resident_id,
        residentName: row.residents && row.residents.name || "Resident",
        residentMobile: row.residents && row.residents.mobile || "",
        category: row.request_type,
        location: row.locality,
        urgency: row.urgency || "Standard",
        description: row.description || "",
        photo: await getPrivatePhotoUrl(row.photo_path),
        photoPath: row.photo_path,
        photoName: row.photo_path ? row.photo_path.split("/").pop() : "",
        submittedDate: formatPowerWatchDate(row.created_at, {
            day: "2-digit", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        }),
        status: row.status === "Pending" ? "Submitted" : row.status,
        assignedCrew: row.assigned_crew || "",
        crewPhone: row.crew_phone || "",
        statusNote: row.status_note || "",
        updatedAt: row.updated_at
    })));

    const mappedBills = bills.map(row => ({
        dbId: row.id,
        billNo: row.bill_number,
        month: row.billing_period || formatPowerWatchDate(row.created_at, { month: "long", year: "numeric" }),
        billingPeriod: row.billing_period || "",
        billDate: formatPowerWatchDate(row.bill_date),
        consumerName: row.residents && row.residents.name || "Resident",
        consumerId: row.consumer_id || row.residents && row.residents.consumer_id || "",
        unitsConsumed: Number(row.units_consumed || 0),
        totalAmount: Number(row.amount || 0),
        amount: Number(row.amount || 0),
        dueDate: formatPowerWatchDate(row.due_date),
        status: row.payment_status === "Paid" ? "Paid" : "Pending",
        paidDate: formatPowerWatchDate(row.paid_at),
        paymentMode: row.payment_mode || (row.payment_status === "Paid" ? "Manual status record" : "Pending"),
        txnId: null,
        createdAt: row.created_at
    }));

    const currentBill = mappedBills.find(bill => bill.status !== "Paid") || mappedBills[0] || null;
    powerWatchData.bills = {
        current: currentBill,
        history: currentBill ? mappedBills.filter(bill => bill !== currentBill) : []
    };
    powerWatchData.complaints = mappedComplaints;
    powerWatchData.maintenance = mappedMaintenance;
    powerWatchData.residents = residents.map(row => ({
        dbId: row.id,
        id: row.id,
        name: row.name,
        mobile: row.mobile,
        email: row.email,
        address: row.address || "",
        locality: row.locality || "",
        consumerId: row.consumer_id || "",
        meterNo: row.meter_no || "",
        load: row.load || "",
        registeredDate: row.registered_date || "",
        status: row.status || "Active",
        role: row.role
    }));
    powerWatchData.notifications = notifications.map(row => ({
        id: row.id,
        icon: row.icon || "🔔",
        title: row.title,
        message: row.message,
        time: formatPowerWatchDate(row.created_at, {
            day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
        }),
        unread: !row.is_read
    }));
    powerWatchData.supportRequests = support.map(row => ({
        id: row.ticket_id,
        dbId: row.id,
        residentName: row.resident_name,
        residentMobile: row.resident_mobile,
        category: row.category,
        message: row.message,
        status: row.status,
        submittedAt: row.created_at,
        residentId: row.resident_id
    }));
    powerWatchData.mapZones = zones.map(row => ({
        id: row.id,
        name: row.name,
        area: row.area,
        feeder: row.feeder,
        status: row.status,
        affectedHouses: row.affected_houses,
        voltage: row.voltage || "",
        estRestoration: row.est_restoration || "",
        lineman: row.lineman || "",
        coordinates: { x: Number(row.coordinate_x), y: Number(row.coordinate_y) },
        details: row.details || ""
    }));
    powerWatchData.recentActivity = activity.map(row => ({
        id: row.id,
        title: row.title,
        desc: row.description || "",
        type: row.activity_type,
        targetId: row.target_id || "",
        status: row.status || "",
        time: formatPowerWatchDate(row.created_at, {
            day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
        })
    }));

    powerWatchDataRole = role;
    return powerWatchData;
}

function startPowerWatchRealtime(onUpdate) {
    const client = requireSupabaseClient();
    if (powerWatchRealtimeChannel) {
        client.removeChannel(powerWatchRealtimeChannel);
        powerWatchRealtimeChannel = null;
    }

    const channel = client.channel(`powerwatch-${powerWatchDataRole || "user"}-${Date.now()}`);
    const tables = [
        "outage_reports",
        "maintenance_requests",
        "bills",
        "feedback",
        "notifications",
        "support_requests",
        "map_zones",
        "recent_activity"
    ];
    tables.forEach(table => {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
            if (powerWatchRefreshTimer) clearTimeout(powerWatchRefreshTimer);
            powerWatchRefreshTimer = setTimeout(async () => {
                try {
                    await loadPowerWatchData(powerWatchDataRole);
                    if (typeof onUpdate === "function") onUpdate();
                } catch (error) {
                    console.error("[PowerWatch] Realtime data refresh failed:", error);
                }
            }, 250);
        });
    });
    powerWatchRealtimeChannel = channel.subscribe(status => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error("[PowerWatch] Realtime subscription failed:", status);
        }
    });
}

function stopPowerWatchRealtime() {
    if (!powerWatchRealtimeChannel || typeof supabaseClient === "undefined") return;
    supabaseClient.removeChannel(powerWatchRealtimeChannel);
    powerWatchRealtimeChannel = null;
    if (powerWatchRefreshTimer) {
        clearTimeout(powerWatchRefreshTimer);
        powerWatchRefreshTimer = null;
    }
}

function clearPowerWatchData() {
    powerWatchData.complaints = [];
    powerWatchData.maintenance = [];
    powerWatchData.bills = { current: null, history: [] };
    powerWatchData.residents = [];
    powerWatchData.notifications = [];
    powerWatchData.recentActivity = [];
    powerWatchData.mapZones = [];
    powerWatchData.supportRequests = [];
    powerWatchDataRole = null;
}

function getComplaints() { return powerWatchData.complaints; }
function getMaintenance() { return powerWatchData.maintenance; }
function getBills() { return powerWatchData.bills; }
function getResidents() { return powerWatchData.residents; }
function getNotifications() { return powerWatchData.notifications; }
function getRecentActivity() { return powerWatchData.recentActivity; }
function getMapZones() { return powerWatchData.mapZones; }
function getSupportRequests() { return powerWatchData.supportRequests; }
function getHistory() {
    return powerWatchData.complaints.map(complaint => ({
        id: complaint.id,
        date: complaint.timeReported,
        category: complaint.category,
        location: [complaint.address, complaint.locality].filter(Boolean).join(", "),
        duration: complaint.status === "Resolved" ? "Restored" : complaint.status,
        cause: complaint.description,
        status: complaint.status,
        feedback: complaint.feedback || null
    }));
}

function saveComplaints() { throw new Error("Complaint changes must be written through Supabase."); }
function saveMaintenance() { throw new Error("Maintenance changes must be written through Supabase."); }
function saveBills() { throw new Error("Bill changes must be written through Supabase."); }
function saveResidents() { throw new Error("Resident changes must be written through Supabase."); }
function saveHistory() { throw new Error("Outage history is derived from Supabase outage reports."); }
function saveNotifications() { throw new Error("Notifications must be written through Supabase."); }
function saveRecentActivity() { throw new Error("Recent activity is generated by database triggers."); }
function saveMapZones() { throw new Error("Map zones must be written through Supabase."); }
function saveSupportRequests() { throw new Error("Support requests must be written through Supabase."); }

async function saveComplaintFeedback(complaintId, rating, category, comment) {
    const client = requireSupabaseClient();
    const complaint = powerWatchData.complaints.find(item => item.id === complaintId);
    if (!complaint || complaint.status !== "Resolved") {
        throw new Error("Feedback can only be submitted for a resolved complaint.");
    }

    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) throw new Error("Please sign in before submitting feedback.");

    const { data: profile, error: profileError } = await client
        .from("residents")
        .select("id")
        .eq("user_id", authData.user.id)
        .single();
    if (profileError) throw profileError;

    const { error } = await client.from("feedback").insert({
        outage_report_id: complaint.dbId,
        resident_id: profile.id,
        rating: Number(rating),
        category,
        comments: comment.trim()
    });
    if (error) throw error;

    return true;
}

async function broadcastNotification(title, message, icon) {
    const client = requireSupabaseClient();
    const { data: residents, error: residentsError } = await client
        .from("residents")
        .select("id");
    if (residentsError) throw residentsError;
    if (!residents.length) {
        throw new Error("No resident profiles are available to receive this notice.");
    }

    const { error } = await client.from("notifications").insert(
        residents.map(resident => ({
            resident_id: resident.id,
            title,
            message,
            icon: icon || "📢",
            is_read: false
        }))
    );
    if (error) throw error;
}
