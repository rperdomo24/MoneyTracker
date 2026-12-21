import {
  ArrowLeftRight, Baby, BadgeCheck, BadgeDollarSign, Banknote, BookOpen, Brain, Briefcase, Bus, Cable, Cake, Car, CarTaxiFront, ChartColumn, ChartPie, CircleAlert,
  CircleDollarSign, CircleHelp, Coffee, Construction, CreditCard, Drama, Dices, DollarSign, Droplets, Dumbbell, Egg, FileText, Film, Flower2, Fuel, Gamepad2, Gem,
  Gift, GraduationCap, Hammer, Heart, Hospital, House, IceCreamCone, Info, Landmark, Laptop, Monitor, MonitorPlay, Music, PartyPopper, PawPrint, Pill, PiggyBank,
  PersonStanding, PlaneTakeoff, Plug, Pizza, Presentation, Printer, Receipt, Shield, ShieldPlus, Shirt, ShoppingBag, ShoppingBasket, ShoppingCart, Smartphone,
  Soup, Sofa, SprayCan, Sparkles, Star, Sandwich, Tag, Trophy, TrendingDown, TrendingUp, Tv, TrainFront, Users, Utensils, UtensilsCrossed, Bike, Building2, Wallet,
  WashingMachine, Watch, Wifi, Wine, Wrench, Zap, type LucideIcon,
} from 'lucide-react'
import type { AccountIconName, CategoryIconName } from './types'

export const CATEGORY_ICONS: Record<CategoryIconName, LucideIcon> = {
  AttachMoney: DollarSign, WorkOutline: Briefcase, TrendingUp, BusinessCenter: Building2, AccountBalanceWallet: Wallet, MonetizationOn: CircleDollarSign,
  CurrencyExchange: ArrowLeftRight, Paid: BadgeDollarSign, RequestQuote: FileText, SavingsAccount: PiggyBank, Restaurant: UtensilsCrossed, LocalGroceryStore: ShoppingBasket,
  LocalCafe: Coffee, LocalBar: Wine, FastFood: Sandwich, LocalPizza: Pizza, RamenDining: Soup, Icecream: IceCreamCone, Cake, LocalDining: Utensils, Coffee,
  LunchDining: Sandwich, Breakfast: Egg, Commute: Bus, DirectionsCar: Car, FlightTakeoff: PlaneTakeoff, Train: TrainFront, DirectionsBus: Bus, Bike, LocalTaxi: CarTaxiFront,
  LocalGasStation: Fuel, CarRepair: Wrench, Home: House, Bolt: Zap, Water: Droplets, Wifi, PhoneIphone: Smartphone, Cable, CleaningServices: SprayCan, Plumbing: Wrench,
  ElectricalServices: Plug, Security: Shield, LocalHospital: Hospital, FitnessCenter: Dumbbell, Medication: Pill, Psychology: Brain, Spa: Flower2, SelfImprovement: PersonStanding,
  HealthAndSafety: ShieldPlus, SportsEsports: Gamepad2, Tv, MusicNote: Music, Movie: Film, TheaterComedy: Drama, SportsFootball: Trophy, SportsBasketball: Trophy,
  SportsTennis: Trophy, Casino: Dices, Nightlife: PartyPopper, Weekend: Sofa, ShoppingCart, LocalMall: ShoppingBag, CreditCard, Payments: Banknote, Checkroom: Shirt, Diamond: Gem,
  Watch, Redeem: Gift, School: GraduationCap, MenuBook: BookOpen, Computer: Monitor, Laptop, Print: Printer, Class: Presentation, Pets: PawPrint, BabyChangingStation: Baby,
  Celebration: PartyPopper, CardGiftcard: Gift, FamilyRestroom: Users, ChildCare: Baby, Elderly: PersonStanding, PersonalVideo: MonitorPlay, Savings: PiggyBank,
  AccountBalance: Landmark, CreditScore: BadgeCheck, Receipt, TrendingDown, PieChart: ChartPie, Assessment: ChartColumn, Construction, LocalLaundryService: WashingMachine,
  DryCleaning: Shirt, Handyman: Hammer, Carpenter: Hammer, Electrical: Plug, EmojiEvents: Trophy, Star, Favorite: Heart, NewReleases: Sparkles, Error: CircleAlert, Help: CircleHelp,
  Info, Category: Tag,
}

export const ACCOUNT_ICONS: Record<AccountIconName, LucideIcon> = {
  Wallet, AccountBalance: Landmark, Savings: PiggyBank, CreditCard, Money: Banknote, AttachMoney: DollarSign, Payments: Banknote,
}

export const FALLBACK_CATEGORY_ICON: LucideIcon = Tag
export const FALLBACK_ACCOUNT_ICON: LucideIcon = Wallet
