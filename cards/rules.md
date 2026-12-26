# Carton comparison rules | 整箱比价规则
Compare a single delivery from one supplier for interchangeable labels. Choose the correct month. Demand and storage are in individual labels. Each interval includes both endpoints. A missing billing unit stops the comparison.
Convert a price to carton cost by multiplying by the number of billed units in one carton. Legal orders start at the minimum and increase by the step. Keep only whole orders within storage and stock. Add flat freight unless the goods subtotal reaches the free threshold. A larger shipment may cost less. Test the smallest feasible order and the first feasible free shipment. Within either freight band, more cartons always cost more.
Rank by delivered total, then fewer pieces. Report ties. Do not split orders or infer taxes, discounts, volume, availability or other currencies.
一单一家。按张检查需求和库容。计价单位缺失就先询价。起订量加整数倍增量，按货款判断包邮门槛。到货总价相同优先数量少，仍相同则并列。

{"id":"rules","unit":"fen","months":{"april":"willow-april","may":"willow-may"},"always":["cedar","elm"],"optional":"birch"}
