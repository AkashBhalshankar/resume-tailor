"""Company names with tech hiring in India. Used once to discover which ATS board each one runs."""
NAMES = """
Razorpay, PhonePe, Groww, Zerodha, CRED, Meesho, Swiggy, Zomato, Flipkart, Myntra, Ola, Uber, Rapido, Dunzo, Zepto,
BigBasket, Nykaa, Lenskart, Urban Company, Paytm, PolicyBazaar, Freshworks, Zoho, Chargebee, Postman, BrowserStack,
Hasura, Sprinklr, Druva, Icertis, Uniphore, Observe AI, Nutanix, ThoughtSpot, Zeta, Rubrik, Pine Labs, Juspay,
Cashfree, BharatPe, Slice, Jar, Navi, Jupiter, Fi Money, Kreditbee, Lendingkart, OfBusiness, Udaan, Delhivery,
Shadowfax, Licious, Curefit, Cult.fit, PharmEasy, 1mg, Practo, Innovaccer, Sigmoid, Fractal, Tredence, LatentView,
Mu Sigma, Gramener, Tiger Analytics, Quantiphi, Mad Street Den, Vue.ai, Haptik, Yellow.ai, Gupshup, Sarvam AI,
Krutrim, Ola Krutrim, Observe.AI, Wadhwani AI, Qure.ai, Niramai, SigTuple, Tricog, Artivatic, Skit.ai, Vernacular.ai,
Active.ai, Rephrase.ai, Pixxel, Skylark Drones, Ideaforge, Dhruva Space, Agnikul, Skyroot, Whatfix, MindTickle,
Hevo Data, Atlan, Rudderstack, Clevertap, MoEngage, WebEngage, Netcore, Exotel, Knowlarity, Plivo, Kaleyra,
Airtel, Jio, Infosys, Wipro, TCS, HCL, Tech Mahindra, LTIMindtree, Mphasis, Persistent, Coforge, Hexaware,
Cognizant, Capgemini, Accenture, Deloitte, EY, KPMG, PwC, McKinsey, BCG, Bain, Thoughtworks, Nagarro, EPAM,
Globant, Endava, Publicis Sapient, Tekion, Turing, Toptal, Andela, Deel, Remote, Rippling, Gusto, Brex, Ramp,
Stripe, Databricks, Snowflake, Confluent, Elastic, MongoDB, Datadog, Cloudflare, Twilio, Okta, Coinbase, GitLab,
Samsara, Toast, Airbnb, Atlassian, Intuit, Adobe, Salesforce, ServiceNow, Workday, VMware, Cisco, Dell, HP, Intel,
Nvidia, AMD, Qualcomm, Texas Instruments, Micron, Western Digital, Seagate, Sandisk, Synopsys, Cadence, Siemens,
Bosch, Honeywell, GE, Schneider Electric, ABB, Philips, Medtronic, Eurofins, Experian, Equifax, TransUnion,
Mastercard, Visa, American Express, Goldman Sachs, JPMorgan, Morgan Stanley, Barclays, Citi, HSBC, Wells Fargo,
BlackRock, State Street, Fidelity, Vanguard, Nasdaq, Bloomberg, Thomson Reuters, Wolters Kluwer, Gartner, Nielsen,
Pega, Appian, UiPath, Automation Anywhere, Celonis, Zycus, Coupa, Anaplan, Avalara, Vertex, Zuora, HighRadius,
Amagi, Cars24, CarDekho, Spinny, Acko, Digit, Zeta, Setu, Perfios, Signzy, IDfy, HyperVerge, Onfido, Bureau,
Darwinbox, Keka, Leena AI, Mindtree, Prox Works, Digitals, Luxasia, Trackmind, Lingaro, 100ms, Onit, Brillio,
Perplexity, OpenAI, Anthropic, Cohere, Mistral, Deepgram, ElevenLabs, Synthesia, Runway, Replit, Supabase, Vercel,
Notion, Linear, Retool, Zapier, Airtable, Glean, Harvey, Decagon, Writer, Pinecone, Weaviate, Qdrant, Chroma,
LangChain, LlamaIndex, Hugging Face, Weights and Biases, Scale AI, Labelbox, Snorkel, Anyscale, Modal, Together AI,
Fireworks AI, Lamini, Cerebras, SambaNova, Groq, Observe, Sierra, Cresta, Gong, Outreach, Clari, Apollo, ZoomInfo,
Amplitude, Mixpanel, Segment, Heap, FullStory, Contentsquare, Hotjar, Sentry, PagerDuty, New Relic, Dynatrace,
Splunk, Sumo Logic, Grafana, HashiCorp, Docker, JFrog, CircleCI, Harness, LaunchDarkly, Optimizely, Figma, Canva,
Miro, Slack, Zoom, Dropbox, Box, Asana, Monday, ClickUp, Smartsheet, Freshdesk, Zendesk, Intercom, Drift, HubSpot,
Mailchimp, Klaviyo, Braze, Iterable, Sendbird, Stream, Agora, Twilio Segment, Postman Inc, Kong, Apigee, MuleSoft,
Informatica, Talend, Fivetran, dbt Labs, Airbyte, Starburst, Dremio, Cloudera, Teradata, Qlik, Tableau, Looker,
ThoughtSpot Inc, Sisense, Domo, Alteryx, DataRobot, H2O.ai, Dataiku, Domino Data Lab, Seldon, Arize, Fiddler,
""".replace("\n", " ")


def slug_variants(name: str):
    base = "".join(c if c.isalnum() or c in " -." else "" for c in name.strip()).lower()
    words = base.replace(".", " ").replace("-", " ").split()
    if not words:
        return []
    out = ["".join(words), "-".join(words)]
    if len(words) > 1:
        out.append(words[0])
    return list(dict.fromkeys(out))


def all_names():
    return list(dict.fromkeys(n.strip() for n in NAMES.split(",") if n.strip()))
