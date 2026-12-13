/**
 * Dữ liệu mẫu toàn diện các làng nghề thủ công truyền thống tiêu biểu khắp 3 miền Việt Nam.
 * Mỗi làng nghề gồm: tài khoản nghệ nhân (đã duyệt), hồ sơ xưởng (tọa độ bản đồ thực tế,
 * câu chuyện di sản, giờ tham quan, thư viện ảnh, chứng nhận), tác phẩm tiêu biểu,
 * ảnh chi tiết và nhật ký công đoạn chế tác (cho trang truy xuất QR).
 */

const VIETNAM_CRAFT_VILLAGES = [
  // ===================== MIỀN BẮC =====================
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Hữu Thắng',
      email: 'gom.chudau@vcraft.vn'
    },
    profile: {
      slug: 'gom-co-chu-dau-hai-duong',
      workshopName: 'Xưởng Gốm Cổ Chu Đậu Hải Dương',
      story: 'Làng gốm Chu Đậu bên bờ sông Thái Bình từng rực rỡ từ thế kỷ XIV–XVII với dòng gốm hoa lam xuất khẩu khắp thế giới. Xưởng kế thừa bài men tro trấu trắng ngà độc đáo và nét vẽ lam cổ thanh thoát, tái hiện hồn cốt gốm đạo Đại Việt.',
      address: 'Thôn Chu Đậu, xã Thái Tân, huyện Nam Sách, Hải Dương',
      latitude: 21.0447,
      longitude: 106.3167,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456101',
      coverImage: '/images/heritage/villages/chu-dau-pottery.webp',
      galleryImages: ['/images/heritage/pottery-hands.webp', '/images/heritage/pottery-kiln.webp'],
      certificateImage: '/images/heritage/villages/chu-dau-pottery.webp'
    },
    products: [
      {
        slug: 'binh-ty-ba-hoa-lam-men-tro-trau-chu-dau',
        name: 'Bình Tỳ Bà Hoa Lam Men Tro Trấu Chu Đậu',
        category: 'Gốm sứ',
        description: 'Bình Tỳ Bà dáng cổ điển phủ lớp men tro trấu nếp cái hoa vàng trắng ngà, vẽ tay họa tiết hoa cúc dây bằng màu xanh cô-ban truyền thống và nung ở 1240 độ C.',
        price: 2450000,
        inventory: 6,
        heroImage: '/images/heritage/villages/chu-dau-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-hands.webp', alt: 'Tạo hình bình Tỳ Bà trên bàn xoay Chu Đậu' },
          { path: '/images/heritage/pottery-kiln.webp', alt: 'Nung gốm hoa lam Chu Đậu' }
        ],
        steps: [
          { title: 'Tuyển đất sét trắng và lắng lọc', description: 'Đất sét cao lanh vùng Chí Linh được ngâm lọc nhiều lượt để đạt độ mịn tinh khiết.', occurredAt: '2024-03-02T08:00:00.000Z', imagePath: '/images/heritage/tho-ha-pottery.webp' },
          { title: 'Vuốt dáng bình Tỳ Bà trên bàn xoay', description: 'Nghệ nhân tạo thân bình thon cổ, bụng tròn đầy chuẩn tỷ lệ gốm cổ thế kỷ XV.', occurredAt: '2024-03-06T09:30:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Vẽ hoa lam cúc dây và tráng men tro trấu', description: 'Vẽ tay bút lông họa tiết hoa cúc dây dưới men, phủ lớp men tro trấu nếp cái hoa vàng.', occurredAt: '2024-03-10T14:00:00.000Z', imagePath: '/images/heritage/vintage-pottery.webp' },
          { title: 'Nung lò gas – củi ở 1240°C', description: 'Nung chậm giữ sắc lam sâu thẳm và nền men trắng ngà dịu mắt.', occurredAt: '2024-03-14T10:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Vũ Hữu Nhung',
      email: 'gom.phulang@vcraft.vn'
    },
    profile: {
      slug: 'gom-men-da-luon-phu-lang',
      workshopName: 'Xưởng Gốm Men Da Lươn Phù Lãng',
      story: 'Nằm bên dòng sông Cầu thơ mộng, làng gốm Phù Lãng nổi tiếng hơn 700 năm với dòng gốm sành men da lươn màu vàng nâu trầm ấm. Kỹ thuật đắp nổi chạm bong thủ công tạo nên những bức phù điêu mộc mạc đậm hồn quê Kinh Bắc.',
      address: 'Xã Phù Lãng, thị xã Quế Võ, Bắc Ninh',
      latitude: 21.1325,
      longitude: 106.2650,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456102',
      coverImage: '/images/heritage/villages/phu-lang-pottery.webp',
      galleryImages: ['/images/heritage/tho-ha-pottery.webp', '/images/heritage/pottery-hands.webp'],
      certificateImage: '/images/heritage/villages/phu-lang-pottery.webp'
    },
    products: [
      {
        slug: 'binh-gom-men-da-luon-dap-noi-phu-lang',
        name: 'Bình Gốm Men Da Lươn Đắp Nổi Hoa Sen Phù Lãng',
        category: 'Gốm sứ',
        description: 'Chế tác từ đất sét hồng nhạt đặc trưng vùng Bắc Giang, phủ men da lươn tự nhiên từ tro củi và phù sa, đắp nổi cành sen thủ công mộc mạc đầy sức sống.',
        price: 1650000,
        inventory: 10,
        heroImage: '/images/heritage/villages/phu-lang-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-hands.webp', alt: 'Đắp nổi hoa sen trên thân gốm Phù Lãng' },
          { path: '/images/heritage/tho-ha-pottery.webp', alt: 'Sắc men nâu vàng mộc mạc Phù Lãng' }
        ],
        steps: [
          { title: 'Nhào luyện đất sét hồng Thống Vát', description: 'Đất sét được phơi đập, ngâm ủ và xéo kỹ để đạt độ dẻo dai.', occurredAt: '2024-03-01T08:30:00.000Z', imagePath: '/images/heritage/tho-ha-pottery.webp' },
          { title: 'Tạo dáng và đắp nổi họa tiết', description: 'Nghệ nhân vuốt dáng bình và nặn tay từng cánh sen đắp nổi sống động.', occurredAt: '2024-03-05T13:30:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Phủ men da lươn và nung củi 3 ngày', description: 'Tráng men tro cây rừng rồi nung củi thông tạo sắc vàng nâu óng ánh đặc trưng.', occurredAt: '2024-03-11T09:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Trịnh Văn Hiền',
      email: 'gom.thoha@vcraft.vn'
    },
    profile: {
      slug: 'lang-gom-sanh-co-tho-ha',
      workshopName: 'Xưởng Gốm Sành Cổ Thổ Hà',
      story: 'Làng cổ Thổ Hà bao bọc ba mặt sông Cầu từng là một trong ba trung tâm gốm lớn nhất miền Bắc. Gốm Thổ Hà không tráng men nhưng nung chín già tới độ hóa sành, gõ vang như chuông đồng, sắc nâu sẫm trầm mặc.',
      address: 'Thôn Thổ Hà, xã Vân Hà, thị xã Việt Yên, Bắc Giang',
      latitude: 21.2292,
      longitude: 106.0389,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456103',
      coverImage: '/images/heritage/tho-ha-pottery.webp',
      galleryImages: ['/images/heritage/pottery-kiln.webp', '/images/heritage/vintage-pottery.webp'],
      certificateImage: '/images/heritage/pottery-hands.webp'
    },
    products: [
      {
        slug: 'chum-sanh-khong-men-co-truyen-tho-ha',
        name: 'Chum Sành Không Men Cổ Truyền Thổ Hà 30 Lít',
        category: 'Gốm sứ',
        description: 'Chum sành đun củi truyền thống hoàn toàn không tráng men, thành sành đặc chắc giúp ủ rượu, đựng tương êm dịu và giữ hương vị nguyên bản hàng chục năm.',
        price: 1450000,
        inventory: 12,
        heroImage: '/images/heritage/tho-ha-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-kiln.webp', alt: 'Lò nung chum sành Thổ Hà' }
        ],
        steps: [
          { title: 'Chọn đất sét xanh ven sông Cầu', description: 'Đất sét giàu khoáng chất tự nhiên được ủ kỹ cho dẻo mịn.', occurredAt: '2024-02-20T08:00:00.000Z', imagePath: '/images/heritage/tho-ha-pottery.webp' },
          { title: 'Dải con chạch và vuốt tạo dáng chum', description: 'Kết hợp kỹ thuật dải đất vòng và bàn xoay thủ công cho thành chum dày đều.', occurredAt: '2024-02-24T10:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Nung già lửa hóa sành tự nhiên', description: 'Nung liên tục ở nhiệt độ cao để đất tự kết khối, tạo sắc nâu sẫm bóng mịn không cần men.', occurredAt: '2024-03-01T15:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Đăng Chế',
      email: 'tranh.dongho@vcraft.vn'
    },
    profile: {
      slug: 'tranh-dan-gian-dong-ho-bac-ninh',
      workshopName: 'Xưởng Tranh Dân Gian Đông Hồ',
      story: 'Hơn 500 năm lưu giữ di sản tranh khắc gỗ dân gian bên bờ sông Đuống. Mỗi bức tranh Đông Hồ đều được in thủ công từ ván khắc gỗ thị trên nền giấy dó quét điệp óng ánh, sử dụng hoàn toàn sắc màu thiên nhiên từ sỏi son, lá chàm, hoa hòe và than lá tre.',
      address: 'Khu phố Đông Khê, phường Song Hồ, thị xã Thuận Thành, Bắc Ninh',
      latitude: 21.0736,
      longitude: 106.0772,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Tranh dân gian, Giấy dó',
      phone: '0913456104',
      coverImage: '/images/heritage/villages/dong-ho-painting.webp',
      galleryImages: ['/images/heritage/villages/hang-trong-painting.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/villages/dong-ho-painting.webp'
    },
    products: [
      {
        slug: 'tranh-dam-cuoi-chuot-dong-ho-giay-diep',
        name: 'Tranh Dân Gian Đám Cưới Chuột In Mộc Bản Giấy Điệp',
        category: 'Tranh dân gian',
        description: 'Bản in thủ công 5 ván khắc gỗ thị cổ trên giấy dó quét vỏ sò điệp lấp lánh, màu sắc tự nhiên bền bỉ hàng trăm năm, kèm khung gỗ hương trang trọng.',
        price: 880000,
        inventory: 18,
        heroImage: '/images/heritage/villages/dong-ho-painting.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Trưng bày tranh dân gian Đông Hồ' }
        ],
        steps: [
          { title: 'Quét hồ điệp lên giấy dó truyền thống', description: 'Nghiền vỏ sò điệp trộn hồ nếp, dùng chổi lá thông quét đều tạo ánh xà cừ tự nhiên.', occurredAt: '2024-02-15T08:30:00.000Z', imagePath: '/images/heritage/incense-workshop.webp' },
          { title: 'Pha chế màu tự nhiên từ thảo mộc và khoáng chất', description: 'Chuẩn bị màu vàng hoa hòe, đỏ sỏi son, xanh lá chàm và đen than lá tre.', occurredAt: '2024-02-17T10:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' },
          { title: 'In từng bản khắc màu và ván nét đen cuối cùng', description: 'Úp giấy lên từng ván gỗ thị, dùng xơ mướp xoa đều tay để màu thấm sắc nét.', occurredAt: '2024-02-19T14:30:00.000Z', imagePath: '/images/heritage/rattan-display.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Lê Đình Nghiên',
      email: 'tranh.hangtrong@vcraft.vn'
    },
    profile: {
      slug: 'tranh-dan-gian-hang-trong-ha-noi',
      workshopName: 'Xưởng Tranh Dân Gian Hàng Trống',
      story: 'Dòng tranh thị thành tinh tế bậc nhất đất kinh kỳ Thăng Long xưa. Tranh Hàng Trống kết hợp tài hoa giữa nét khắc gỗ mực tàu thanh mảnh với kỹ thuật vờn màu phẩm bằng bút lông mềm, tạo độ chuyển sắc huyền ảo và trang nghiêm.',
      address: 'Phố Hàng Trống, quận Hoàn Kiếm, Hà Nội',
      latitude: 21.0308,
      longitude: 105.8497,
      isOpen: 1,
      visitingHours: '09:00 - 18:00 (Thứ 2 - Thứ 7)',
      categories: 'Tranh dân gian, Mỹ nghệ',
      phone: '0913456105',
      coverImage: '/images/heritage/villages/hang-trong-painting.webp',
      galleryImages: ['/images/heritage/villages/dong-ho-painting.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/villages/hang-trong-painting.webp'
    },
    products: [
      {
        slug: 'tranh-ngu-ho-hang-trong-boi-giay-do',
        name: 'Tranh Ngũ Hổ Hàng Trống Bồi Giấy Dó Thủ Công',
        category: 'Tranh dân gian',
        description: 'Kiệt tác tranh thờ Hàng Trống in nét mộc bản đen rồi tô vờn phẩm màu hoàn toàn bằng tay, biểu tượng cho ngũ hành hòa hợp và trấn trạch bình an.',
        price: 2200000,
        inventory: 5,
        heroImage: '/images/heritage/villages/hang-trong-painting.webp',
        images: [
          { path: '/images/heritage/textile-shop.webp', alt: 'Không gian trưng bày tranh Hàng Trống' }
        ],
        steps: [
          { title: 'In bản nét mực tàu trên giấy dó bồi', description: 'In ván khắc gỗ mực tàu sắc nét trên giấy dó xuyến chỉ dẻo dai.', occurredAt: '2024-02-12T09:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' },
          { title: 'Tô vờn màu thủ công bằng bút lông', description: 'Nghệ nhân dùng hai ngòi bút chấm màu và nước vờn sắc đậm nhạt uyển chuyển.', occurredAt: '2024-02-16T14:00:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Bồi biểu lụa và gắn trục gỗ', description: 'Bồi hồ nếp lên nền lụa cổ, ép phẳng và lắp trục treo truyền thống.', occurredAt: '2024-02-20T16:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Đỗ Trọng Đoàn',
      email: 'sonmai.hathai@vcraft.vn'
    },
    profile: {
      slug: 'son-mai-truyen-thong-ha-thai',
      workshopName: 'Xưởng Sơn Mài Truyền Thống Hạ Thái',
      story: 'Làng nghề sơn mài Hạ Thái có lịch sử hơn 200 năm, từng tiến cống sản phẩm cho triều đình. Mỗi tác phẩm trải qua hàng chục lớp sơn ta từ cây sơn Phú Thọ, gắn vỏ trứng, dát vàng quỳ và mài nước tỉ mỉ để đạt độ bóng sâu như gương.',
      address: 'Thôn Hạ Thái, xã Duyên Thái, huyện Thường Tín, Hà Nội',
      latitude: 20.8925,
      longitude: 105.8758,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Sơn mài, Mỹ nghệ',
      phone: '0913456106',
      coverImage: '/images/heritage/villages/ha-thai-lacquer.webp',
      galleryImages: ['/images/heritage/lacquerware.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/villages/ha-thai-lacquer.webp'
    },
    products: [
      {
        slug: 'binh-hoa-son-mai-kham-vo-trung-ha-thai',
        name: 'Bình Hoa Sơn Mài Khảm Vỏ Trứng Dát Vàng Hạ Thái',
        category: 'Sơn mài',
        description: 'Bình gỗ lõi mộc hom vải bó sơn ta 15 lớp, gắn họa tiết hoa sen bằng vỏ trứng vịt nướng và dát vàng quỳ 24K, mài nước thủ công bóng sâu.',
        price: 2900000,
        inventory: 7,
        heroImage: '/images/heritage/villages/ha-thai-lacquer.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Chi tiết khảm vỏ trứng sơn mài Hạ Thái' }
        ],
        steps: [
          { title: 'Bó vải màn và hom vóc sơn ta', description: 'Phủ đất phù sa trộn sơn sống và bó vải màn giúp cốt gỗ bền chắc trăm năm.', occurredAt: '2024-02-05T08:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' },
          { title: 'Gắn vỏ trứng và dát vàng quỳ', description: 'Tỉ mỉ ghép từng mảnh vỏ trứng theo họa tiết sen rồi phủ sơn cánh gián.', occurredAt: '2024-02-14T10:30:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Mài nước đá mịn và đánh bóng thủ công', description: 'Mài dưới dòng nước sạch để lộ sắc trứng trắng ngà và ánh vàng sâu thẳm.', occurredAt: '2024-02-22T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Lê Văn Tuy',
      email: 'nonla.langchuong@vcraft.vn'
    },
    profile: {
      slug: 'lang-non-la-chuong-thanh-oai',
      workshopName: 'Xưởng Nón Lá Cổ Truyền Làng Chuông',
      story: 'Nằm bên bờ sông Đáy, làng Chuông nức tiếng hơn 300 năm với nghề chằm nón lá trắng muốt, thanh mảnh. Từng vành tre vót tròn đều, lá cọ phơi sương là phẳng và mũi khâu cước đều tăm tắp tạo nên biểu tượng duyên dáng của người phụ nữ Việt.',
      address: 'Thôn Chuông, xã Phương Trung, huyện Thanh Oai, Hà Nội',
      latitude: 20.8228,
      longitude: 105.7647,
      isOpen: 1,
      visitingHours: '07:30 - 17:30 (Hằng ngày)',
      categories: 'Nón lá, Mây tre đan',
      phone: '0913456107',
      coverImage: '/images/heritage/villages/lang-chuong-conical-hat.webp',
      galleryImages: ['/images/heritage/bamboo-weaving.webp', '/images/heritage/basket-artisan.webp'],
      certificateImage: '/images/heritage/villages/lang-chuong-conical-hat.webp'
    },
    products: [
      {
        slug: 'non-la-lang-chuong-quai-lua-to-tam',
        name: 'Nón Lá Làng Chuông 16 Vành Quai Lụa Tơ Tằm',
        category: 'Nón lá',
        description: 'Nón lá chằm tay từ lá cọ non tuyển chọn, 16 vành tre cật vót mịn đều, khâu chỉ tơ bền đẹp kèm quai lụa Vạn Phúc mềm mại.',
        price: 320000,
        inventory: 35,
        heroImage: '/images/heritage/villages/lang-chuong-conical-hat.webp',
        images: [
          { path: '/images/heritage/bamboo-weaving.webp', alt: 'Chằm nón lá thủ công tại làng Chuông' }
        ],
        steps: [
          { title: 'Vò cát, phơi sương và là phẳng lá cọ', description: 'Lá cọ non được rẽ từng tàu, phơi nắng dịu và là phẳng bằng gang nóng.', occurredAt: '2024-02-10T07:30:00.000Z', imagePath: '/images/heritage/basket-artisan.webp' },
          { title: 'Vót khung 16 vành tre cật', description: 'Tre già được chẻ, vót tròn mảnh và uốn thành 16 vòng tròn đồng tâm trên khuôn nón.', occurredAt: '2024-02-12T09:00:00.000Z', imagePath: '/images/heritage/bamboo-weaving.webp' },
          { title: 'Chằm nón thủ công và nức vành', description: 'Lợp 2 lớp lá xen mo tre, khâu đều tay từng mũi kim và quét dầu bóng chống thấm.', occurredAt: '2024-02-15T14:00:00.000Z', imagePath: '/images/heritage/rattan-master.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Hữu Long',
      email: 'huong.quangphucau@vcraft.vn'
    },
    profile: {
      slug: 'lang-huong-quang-phu-cau-ung-hoa',
      workshopName: 'Xưởng Hương Trầm Cổ Truyền Quảng Phú Cầu',
      story: 'Làng nghề làm tăm hương Quảng Phú Cầu hơn 100 năm tuổi rực rỡ sắc đỏ mỗi độ nắng lên. Hương được se từ bột thảo mộc tự nhiên gồm trầm hương, quế chi, đại hồi, thảo quả trên tăm tre vầu chẻ tay, tỏa mùi thơm thanh khiết ấm cúng.',
      address: 'Xã Quảng Phú Cầu, huyện Ứng Hòa, Hà Nội',
      latitude: 20.7794,
      longitude: 105.7928,
      isOpen: 1,
      visitingHours: '07:30 - 17:30 (Hằng ngày)',
      categories: 'Hương trầm, Thủ công truyền thống',
      phone: '0913456108',
      coverImage: '/images/heritage/incense-field.webp',
      galleryImages: ['/images/heritage/incense-craft.webp', '/images/heritage/incense-workshop.webp'],
      certificateImage: '/images/heritage/incense-craft.webp'
    },
    products: [
      {
        slug: 'hop-huong-tram-thao-moc-quang-phu-cau',
        name: 'Hộp Hương Trầm Thảo Mộc Cổ Truyền Quảng Phú Cầu',
        category: 'Hương trầm',
        description: 'Hương sạch 100% thảo mộc tự nhiên từ trầm bột, nhựa trám, hoa hồi và vỏ quế, tăm tre nhuộm đỏ truyền thống, ít khói và hương thơm dịu nhẹ an toàn.',
        price: 280000,
        inventory: 60,
        heroImage: '/images/heritage/incense-field.webp',
        images: [
          { path: '/images/heritage/incense-craft.webp', alt: 'Phơi bó tăm hương đỏ tại Quảng Phú Cầu' },
          { path: '/images/heritage/incense-workshop.webp', alt: 'Xưởng se hương thảo mộc truyền thống' }
        ],
        steps: [
          { title: 'Chẻ vầu, nhuộm chân hương và phơi nắng', description: 'Tre vầu Thanh Hóa chẻ tăm đều, nhuộm phẩm đỏ và xòe bó phơi dưới nắng tự nhiên.', occurredAt: '2024-02-18T08:00:00.000Z', imagePath: '/images/heritage/incense-field.webp' },
          { title: 'Nghiền và phối trộn 12 vị thảo mộc bắc', description: 'Trộn bột trầm, quế, hồi, đinh hương cùng keo bời lời tự nhiên theo bài thuốc gia truyền.', occurredAt: '2024-02-20T10:30:00.000Z', imagePath: '/images/heritage/incense-workshop.webp' },
          { title: 'Se hương và phơi khô giữ hương thơm', description: 'Se bột thảo mộc bám đều thân tăm, phơi gió nhẹ để giữ trọn tinh dầu thơm.', occurredAt: '2024-02-23T15:00:00.000Z', imagePath: '/images/heritage/incense-craft.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Văn Quyền',
      email: 'lua.nhaxa@vcraft.vn'
    },
    profile: {
      slug: 'lang-lua-to-tam-nha-xa-ha-nam',
      workshopName: 'Xưởng Dệt Lụa Tơ Tằm Nha Xá',
      story: 'Nằm bên bờ sông Hồng dưới chân cầu Yên Lệnh, làng lụa Nha Xá được mệnh danh là "Á hậu lụa Việt Nam". Lụa Nha Xá nổi bật nhờ độ mềm mịn, thoáng mát, óng ả tự nhiên và kỹ thuật nhuộm màu từ củ nâu, lá bàng, cánh kiến.',
      address: 'Thôn Nha Xá, xã Mộc Nam, thị xã Duy Tiên, Hà Nam',
      latitude: 20.6317,
      longitude: 106.0383,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Lụa tơ tằm, Dệt thủ công',
      phone: '0913456109',
      coverImage: '/images/heritage/villages/nha-xa-silk.webp',
      galleryImages: ['/images/heritage/silk-yarn.webp', '/images/heritage/loom-detail.webp'],
      certificateImage: '/images/heritage/villages/nha-xa-silk.webp'
    },
    products: [
      {
        slug: 'tam-lua-to-tam-nhuom-moc-nha-xa',
        name: 'Tấm Lụa Tơ Tằm May Áo Dài Nhuộm Mộc Nha Xá',
        category: 'Lụa tơ tằm',
        description: 'Vải lụa 100% tơ tằm nguyên chất dệt mật độ cao, bề mặt mịn bóng tự nhiên, nhuộm màu thảo mộc từ lá bàng và củ nâu dịu mắt, khổ 90cm x 3,2m.',
        price: 1650000,
        inventory: 14,
        heroImage: '/images/heritage/villages/nha-xa-silk.webp',
        images: [
          { path: '/images/heritage/loom-detail.webp', alt: 'Sợi tơ tằm trên khung dệt Nha Xá' }
        ],
        steps: [
          { title: 'Quay tơ và mắc cửi truyền thống', description: 'Tuyển sợi tơ tằm trắng đều, hồ sợi nhẹ và mắc lên khung cửi.', occurredAt: '2024-02-08T08:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Dệt lụa trơn mật độ cao', description: 'Đánh thoi đều tay để mặt lụa phẳng mịn, không lỗi sợi.', occurredAt: '2024-02-12T11:00:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Chuốt lụa và nhuộm thảo mộc tự nhiên', description: 'Nấu tẩy keo tơ cho lụa mềm rủ, sau đó nhuộm màu tự nhiên và phơi râm.', occurredAt: '2024-02-16T15:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Phạm Thị Nga',
      email: 'chieu.langhoi@vcraft.vn'
    },
    profile: {
      slug: 'lang-chieu-coi-hoi-thai-binh',
      workshopName: 'Xưởng Dệt Chiếu Cói Cổ Truyền Làng Hới',
      story: 'Làng Hới (Tân Lễ, Hưng Hà) được tôn vinh là cái nôi nghề dệt chiếu cói vùng châu thổ sông Hồng với hàng trăm năm lịch sử. Chiếu Hới nổi tiếng sợi cói trắng nhỏ, đan khít, nằm mát mùa hè, ấm mùa đông cùng hoa văn chữ Thọ, long phụng sắc nét.',
      address: 'Xã Tân Lễ, huyện Hưng Hà, Thái Bình',
      latitude: 20.6186,
      longitude: 106.1439,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Dệt chiếu cói, Dệt thủ công',
      phone: '0913456110',
      coverImage: '/images/heritage/hoi-mat-weaving.webp',
      galleryImages: ['/images/heritage/loom-detail.webp', '/images/heritage/rattan-wall.webp'],
      certificateImage: '/images/heritage/hoi-mat-weaving.webp'
    },
    products: [
      {
        slug: 'chieu-coi-hoa-van-det-tay-lang-hoi',
        name: 'Chiếu Cói Dệt Tay Hoa Văn Song Hỷ Làng Hới (1m8 x 2m)',
        category: 'Dệt chiếu cói',
        description: 'Chiếu dệt hoàn toàn thủ công bởi hai thợ trên khung gỗ từ sợi cói nước lợ loại 1, sợi đay xe chắc chắn, in hoa văn truyền thống sắc nét và bền màu.',
        price: 780000,
        inventory: 22,
        heroImage: '/images/heritage/hoi-mat-weaving.webp',
        images: [
          { path: '/images/heritage/loom-detail.webp', alt: 'Khung dệt chiếu cói truyền thống làng Hới' }
        ],
        steps: [
          { title: 'Chẻ cói, phơi nắng và phân loại sợi', description: 'Chọn sợi cói thon dài, trắng đều, phơi đủ nắng để sợi dai và thơm.', occurredAt: '2024-02-09T08:00:00.000Z', imagePath: '/images/heritage/hoi-mat-weaving.webp' },
          { title: 'Dệt chiếu thủ công trên khung gỗ', description: 'Hai nghệ nhân phối hợp nhịp nhàng luồn từng sợi cói và dập go chắc tay.', occurredAt: '2024-02-13T10:00:00.000Z', imagePath: '/images/heritage/loom-detail.webp' },
          { title: 'Khâu viền và in hoa văn thủ công', description: 'Gấp mép biên chắc chắn rồi in hoa văn truyền thống bằng khuôn gỗ và màu tự nhiên.', occurredAt: '2024-02-16T14:30:00.000Z', imagePath: '/images/heritage/rattan-wall.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Văn Cử',
      email: 'dong.daibai@vcraft.vn'
    },
    profile: {
      slug: 'lang-duc-dong-dai-bai-bac-ninh',
      workshopName: 'Xưởng Đúc Đồng Mỹ Nghệ Đại Bái',
      story: 'Làng gò đúc đồng Đại Bái gần 1.000 năm tuổi do tổ nghề Nguyễn Công Truyền truyền dạy từ thời Lý. Nghệ nhân Đại Bái nổi danh với kỹ thuật đúc đồng đỏ, gò chạm thúc nổi tinh xảo từ đồ thờ cúng đến tranh đồng mỹ nghệ.',
      address: 'Xã Đại Bái, huyện Gia Bình, Bắc Ninh',
      latitude: 21.0531,
      longitude: 106.1783,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Đúc đồng, Mỹ nghệ',
      phone: '0913456111',
      coverImage: '/images/heritage/villages/phuong-duc-bronze.webp',
      galleryImages: ['/images/heritage/pottery-kiln.webp', '/images/heritage/lacquerware.webp'],
      certificateImage: '/images/heritage/villages/phuong-duc-bronze.webp'
    },
    products: [
      {
        slug: 'bo-dinh-dong-do-cham-song-long-dai-bai',
        name: 'Bộ Đỉnh Đồng Đỏ Chạm Song Long Chầu Nguyệt Đại Bái',
        category: 'Đúc đồng',
        description: 'Đúc thủ công nguyên khối từ đồng đỏ thanh khiết, chạm khắc hoa văn rồng phượng sắc nét, làm màu giả cổ trầm mặc sang trọng cho không gian thờ tự.',
        price: 8500000,
        inventory: 4,
        heroImage: '/images/heritage/villages/phuong-duc-bronze.webp',
        images: [
          { path: '/images/heritage/lacquerware.webp', alt: 'Chi tiết chạm khắc đồng mỹ nghệ Đại Bái' }
        ],
        steps: [
          { title: 'Tạo mẫu đất sét và đắp khuôn trấu', description: 'Nặn mẫu đỉnh đồng chuẩn tỷ lệ, đắp khuôn bằng đất sét trộn trấu và giấy dó.', occurredAt: '2024-01-20T08:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Nấu chảy đồng đỏ ở 1200°C và rót khuôn', description: 'Nấu đồng nguyên chất trong nồi nung, rót đều tay vào khuôn nung nóng.', occurredAt: '2024-01-28T10:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' },
          { title: 'Sửa nguội, chạm khắc và hun màu giả cổ', description: 'Dỡ khuôn, chạm tỉa từng đường vảy rồng và xử lý màu đồng cổ bền vững.', occurredAt: '2024-02-06T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Đinh Quang Hùng',
      email: 'bac.dongxam@vcraft.vn'
    },
    profile: {
      slug: 'lang-cham-bac-dong-xam-thai-binh',
      workshopName: 'Xưởng Chạm Bạc Mỹ Nghệ Đồng Xâm',
      story: 'Hơn 600 năm hình thành, làng chạm bạc Đồng Xâm nức tiếng với kỹ nghệ chạm lộng, thúc nổi trên bạc và đồng mảnh như sợi tơ. Từng đường búa, mũi đục tạo nên hoa văn tứ linh, tứ quý sống động, tinh vi bậc nhất vùng đồng bằng Bắc Bộ.',
      address: 'Xã Hồng Thái, huyện Kiến Xương, Thái Bình',
      latitude: 20.4158,
      longitude: 106.4539,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Kim hoàn, Mỹ nghệ',
      phone: '0913456112',
      coverImage: '/images/heritage/villages/dong-xam-silver.webp',
      galleryImages: ['/images/heritage/rattan-display.webp', '/images/heritage/pottery-hands.webp'],
      certificateImage: '/images/heritage/villages/dong-xam-silver.webp'
    },
    products: [
      {
        slug: 'dia-bac-cham-thuc-noi-tu-linh-dong-xam',
        name: 'Đĩa Bạc Chạm Thúc Nổi Hoa Văn Tứ Linh Đồng Xâm',
        category: 'Kim hoàn',
        description: 'Đĩa trưng bày chế tác từ bạc nguyên chất, thúc nổi và chạm tỉa thủ công họa tiết Long – Lân – Quy – Phụng sắc sảo, đi kèm đế gỗ mun.',
        price: 4200000,
        inventory: 5,
        heroImage: '/images/heritage/villages/dong-xam-silver.webp',
        images: [
          { path: '/images/heritage/lacquerware.webp', alt: 'Kỹ nghệ chạm bạc Đồng Xâm' }
        ],
        steps: [
          { title: 'Cán tấm bạc và gò dáng đĩa tròn', description: 'Nấu bạc tinh khiết, cán mỏng đều và gò tay tạo dáng đĩa cân đối.', occurredAt: '2024-02-01T08:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Thúc nổi hoa văn trên bàn nhựa thông', description: 'Đặt tấm bạc lên bàn nhựa thông, dùng hàng chục mũi đục thúc tạo khối 3D.', occurredAt: '2024-02-08T11:00:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Chạm tỉa chi tiết và đánh sáng bạc', description: 'Tỉa sắc từng đường nét hoa văn rồi đánh bóng tự nhiên bằng quả bồ kết.', occurredAt: '2024-02-14T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Văn Lăng',
      email: 'khamtrai.chuonngo@vcraft.vn'
    },
    profile: {
      slug: 'lang-kham-trai-chuon-ngo-phu-xuyen',
      workshopName: 'Xưởng Khảm Trai Cổ Truyền Chuôn Ngọ',
      story: 'Được coi là đất tổ nghề khảm trai Việt Nam từ thế kỷ XI với tổ nghề Trương Công Thành. Làng Chuôn Ngọ nổi tiếng với kỹ thuật cắt tỉa vỏ ốc xà cừ, bào ngư ánh ngũ sắc gắn khít vào cốt gỗ gụ, gỗ trắc phẳng lì không một kẽ hở.',
      address: 'Thôn Chuôn Ngọ, xã Chuyên Mỹ, huyện Phú Xuyên, Hà Nội',
      latitude: 20.7336,
      longitude: 105.9219,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Khảm trai, Đồ gỗ mỹ nghệ',
      phone: '0913456113',
      coverImage: '/images/heritage/villages/chuon-ngo-mother-of-pearl.webp',
      galleryImages: ['/images/heritage/lacquerware.webp', '/images/heritage/bamboo-craftsman.webp'],
      certificateImage: '/images/heritage/villages/chuon-ngo-mother-of-pearl.webp'
    },
    products: [
      {
        slug: 'khay-tra-go-trac-kham-oc-xa-cu-chuon-ngo',
        name: 'Khay Trà Gỗ Trắc Khảm Ốc Xà Cừ Mai Điểu Chuôn Ngọ',
        category: 'Khảm trai',
        description: 'Khay trà gỗ trắc đỏ nguyên tấm khảm ốc Singapore ánh đỏ lửa vàng chanh, tích Mai Điểu tỉ mỉ từng sợi lông chim và cánh hoa.',
        price: 3600000,
        inventory: 6,
        heroImage: '/images/heritage/villages/chuon-ngo-mother-of-pearl.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Họa tiết khảm trai tinh xảo Chuôn Ngọ' }
        ],
        steps: [
          { title: 'Tuyển vỏ ốc xà cừ và cưa lọng theo mẫu', description: 'Chọn mảnh ốc ánh ngũ sắc đẹp nhất, mài mỏng và cưa thủ công từng chi tiết nhỏ.', occurredAt: '2024-01-25T08:30:00.000Z', imagePath: '/images/heritage/bamboo-craftsman.webp' },
          { title: 'Đục nền gỗ trắc và gắn mảnh ốc bằng sơn ta', description: 'Đục lòng gỗ chính xác theo từng mảnh ốc rồi gắn chìm bằng sơn ta nguyên chất.', occurredAt: '2024-02-03T10:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' },
          { title: 'Tỉa tách nét và đánh bóng vecni cổ truyền', description: 'Dùng dao tỉa khắc gân lá, lông chim trên ốc rồi đánh bóng mịn mượt.', occurredAt: '2024-02-10T15:00:00.000Z', imagePath: '/images/heritage/rattan-display.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Vũ Quốc Vương',
      email: 'go.dongky@vcraft.vn'
    },
    profile: {
      slug: 'lang-do-go-my-nghe-dong-ky',
      workshopName: 'Xưởng Đồ Gỗ Mỹ Nghệ Đồng Kỵ',
      story: 'Làng nghề mộc mỹ nghệ Đồng Kỵ danh tiếng khắp cả nước với kỹ thuật ghép mộng cổ truyền không dùng đinh và nghệ thuật đục chạm kênh bong tinh xảo trên các loại gỗ quý như hương, gụ, trắc, cẩm lai.',
      address: 'Phường Đồng Kỵ, thành phố Từ Sơn, Bắc Ninh',
      latitude: 21.1244,
      longitude: 105.9517,
      isOpen: 1,
      visitingHours: '08:00 - 18:00 (Hằng ngày)',
      categories: 'Đồ gỗ mỹ nghệ, Chạm khắc',
      phone: '0913456114',
      coverImage: '/images/heritage/bamboo-craftsman.webp',
      galleryImages: ['/images/heritage/rattan-display.webp', '/images/heritage/lacquerware.webp'],
      certificateImage: '/images/heritage/bamboo-craftsman.webp'
    },
    products: [
      {
        slug: 'hop-tra-go-huong-cham-tu-quy-dong-ky',
        name: 'Hộp Đựng Trà Gỗ Hương Đá Chạm Tứ Quý Đồng Kỵ',
        category: 'Đồ gỗ mỹ nghệ',
        description: 'Hộp trà gỗ hương đá nguyên khối ghép mộng kín khít giữ hương trà, bốn mặt chạm tay Tùng – Cúc – Trúc – Mai sắc nét và đánh sáp ong tự nhiên.',
        price: 1950000,
        inventory: 9,
        heroImage: '/images/heritage/bamboo-craftsman.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Chạm khắc gỗ mỹ nghệ Đồng Kỵ' }
        ],
        steps: [
          { title: 'Tuyển gỗ hương đá và sấy ổn định', description: 'Chọn phôi gỗ vân đẹp, không nứt dác và để khô tự nhiên trước khi gia công.', occurredAt: '2024-02-02T08:00:00.000Z', imagePath: '/images/heritage/bamboo-craftsman.webp' },
          { title: 'Đục chạm kênh bong bộ tranh Tứ Quý', description: 'Nghệ nhân dùng bộ đục 30 mũi chạm nổi từng nhành tùng, bông cúc sống động.', occurredAt: '2024-02-09T10:30:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Ghép mộng và hoàn thiện sáp ong', description: 'Lắp ghép mộng âm dương chuẩn xác, đánh giấy ráp mịn và xoa sáp ong thơm dịu.', occurredAt: '2024-02-15T14:30:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Hoàng Thị Khương',
      email: 'theu.quatdong@vcraft.vn'
    },
    profile: {
      slug: 'lang-theu-tay-quat-dong-thuong-tin',
      workshopName: 'Xưởng Thêu Tay Nghệ Thuật Quất Động',
      story: 'Làng Quất Động là cái nôi nghề thêu tay Việt Nam từ thế kỷ XVII gắn với tên tuổi tổ nghề Lê Công Hành. Các nghệ nhân sử dụng hàng chục sắc chỉ tơ tằm tạo nên những bức tranh thêu chuyển màu mềm mại như tranh thủy mặc.',
      address: 'Xã Quất Động, huyện Thường Tín, Hà Nội',
      latitude: 20.8267,
      longitude: 105.8736,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Thêu ren, Dệt thủ công',
      phone: '0913456115',
      coverImage: '/images/heritage/villages/quat-dong-embroidery.webp',
      galleryImages: ['/images/heritage/silk-yarn.webp', '/images/heritage/textile-shop.webp'],
      certificateImage: '/images/heritage/villages/quat-dong-embroidery.webp'
    },
    products: [
      {
        slug: 'tranh-theu-tay-hoa-sen-to-tam-quat-dong',
        name: 'Tranh Thêu Tay Hoa Sen Chỉ Tơ Tằm Quất Động',
        category: 'Thêu ren',
        description: 'Tranh thêu tay 100% chỉ tơ tằm trên nền lụa trắng, kỹ thuật đâm xô chuyển sắc 12 tông hồng và xanh cốm, khung gỗ gụ tinh tế.',
        price: 2750000,
        inventory: 6,
        heroImage: '/images/heritage/villages/quat-dong-embroidery.webp',
        images: [
          { path: '/images/heritage/silk-yarn.webp', alt: 'Chỉ tơ tằm nhuộm màu cho tranh thêu Quất Động' }
        ],
        steps: [
          { title: 'Căng lụa lên khung và vẽ mẫu hoa sen', description: 'Căng phẳng tấm lụa tơ tằm trắng trên khung gỗ và phác thảo bố cục sen thanh tao.', occurredAt: '2024-01-22T08:00:00.000Z', imagePath: '/images/heritage/loom-detail.webp' },
          { title: 'Phối chỉ tơ và thêu kỹ thuật đâm xô', description: 'Chẻ nhỏ sợi chỉ tơ để thêu chuyển màu cánh sen mượt mà, tạo chiều sâu ánh sáng.', occurredAt: '2024-02-04T10:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Hoàn thiện viền nét và đóng khung bảo quản', description: 'Kiểm tra từng mũi kim, là hơi nhẹ và lồng khung kính chống ẩm.', occurredAt: '2024-02-14T15:30:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Vũ Thị Hồng',
      email: 'theu.vanlam@vcraft.vn'
    },
    profile: {
      slug: 'lang-theu-ren-van-lam-ninh-binh',
      workshopName: 'Xưởng Thêu Ren Cổ Truyền Văn Lâm',
      story: 'Nằm ngay bên quần thể danh thắng Tam Cốc – Bích Động, làng thêu ren Văn Lâm có truyền thống hơn 700 năm từ thời nhà Trần. Nổi tiếng với kỹ thuật thêu ren rút sợi, thêu trắng trên vải lanh và lụa tinh khôi được bạn bè quốc tế ưa chuộng.',
      address: 'Thôn Văn Lâm, xã Ninh Hải, huyện Hoa Lư, Ninh Bình',
      latitude: 20.2186,
      longitude: 105.9322,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Thêu ren, Dệt thủ công',
      phone: '0913456116',
      coverImage: '/images/heritage/villages/van-lam-embroidery.webp',
      galleryImages: ['/images/heritage/textile-shop.webp', '/images/heritage/silk-yarn.webp'],
      certificateImage: '/images/heritage/villages/van-lam-embroidery.webp'
    },
    products: [
      {
        slug: 'khan-trai-ban-theu-ren-trang-van-lam',
        name: 'Khăn Trải Bàn Thêu Ren Rút Sợi Trắng Văn Lâm',
        category: 'Thêu ren',
        description: 'Khăn trải bàn vải lanh tự nhiên thêu ren thủ công hoa cúc và lưới rút sợi tinh tế, mang vẻ đẹp thanh lịch cho phòng trà và bàn tiệc.',
        price: 1350000,
        inventory: 11,
        heroImage: '/images/heritage/villages/van-lam-embroidery.webp',
        images: [
          { path: '/images/heritage/textile-shop.webp', alt: 'Sản phẩm thêu ren trắng làng Văn Lâm' }
        ],
        steps: [
          { title: 'Cắt vải lanh và rút sợi tạo khung ren', description: 'Đếm từng sợi vải lanh rút đều để tạo ô lưới cho họa tiết ren cổ điển.', occurredAt: '2024-02-03T08:00:00.000Z', imagePath: '/images/heritage/loom-detail.webp' },
          { title: 'Thêu nối lưới và hoa nổi thủ công', description: 'Dùng chỉ cotton trắng thêu mũi sa hạt, mũi bó tạo họa tiết nổi mềm mại.', occurredAt: '2024-02-11T10:30:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Giặt hồ trắng và là phẳng thành phẩm', description: 'Giặt sạch bằng nước ấm, phơi nắng dịu và là phẳng tinh tươm.', occurredAt: '2024-02-17T14:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Vàng Thị Mai',
      email: 'lanh.lungtam@vcraft.vn'
    },
    profile: {
      slug: 'lang-det-lanh-lung-tam-ha-giang',
      workshopName: 'Hợp Tác Xã Dệt Lanh Thổ Cẩm Lùng Tám',
      story: 'Nằm giữa cao nguyên đá Đồng Văn hùng vĩ, làng dệt lanh Lùng Tám của đồng bào Mông lưu giữ 41 công đoạn làm vải lanh hoàn toàn thủ công từ tuốt vỏ cây lanh, nối sợi, dệt khung gỗ đến vẽ sáp ong và nhuộm chàm tự nhiên.',
      address: 'Xã Lùng Tám, huyện Quản Bạ, Hà Giang',
      latitude: 23.0958,
      longitude: 105.0086,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Hằng ngày)',
      categories: 'Dệt thổ cẩm, Dệt thủ công',
      phone: '0913456117',
      coverImage: '/images/heritage/villages/lung-tam-flax.webp',
      galleryImages: ['/images/heritage/loom-detail.webp', '/images/heritage/silk-yarn.webp'],
      certificateImage: '/images/heritage/villages/lung-tam-flax.webp'
    },
    products: [
      {
        slug: 'khan-lanh-ve-sap-ong-nhuom-cham-lung-tam',
        name: 'Khăn Vải Lanh Vẽ Sáp Ong Nhuộm Chàm Lùng Tám',
        category: 'Dệt thổ cẩm',
        description: 'Vải lanh 100% dệt tay từ sợi cây lanh cao nguyên đá, vẽ hoa văn hình học bằng sáp ong nóng chảy và nhuộm chàm rừng tự nhiên nhiều nước.',
        price: 860000,
        inventory: 15,
        heroImage: '/images/heritage/villages/lung-tam-flax.webp',
        images: [
          { path: '/images/heritage/loom-detail.webp', alt: 'Dệt vải lanh truyền thống tại Lùng Tám' }
        ],
        steps: [
          { title: 'Tách vỏ lanh, giã mềm và nối sợi thủ công', description: 'Vỏ cây lanh phơi khô được tước sợi nhỏ, giã mềm trong cối gỗ và nối bằng tay.', occurredAt: '2024-02-01T08:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Dệt vải lanh và vẽ hoa văn sáp ong', description: 'Dệt khung gỗ rồi dùng bút đồng chấm sáp ong nóng vẽ họa tiết truyền thống người Mông.', occurredAt: '2024-02-08T10:30:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Nhuộm chàm rừng và nấu tan sáp ong', description: 'Nhúng chàm nhiều lần rồi luộc nước sôi để sáp tan, hiện lên hoa văn trắng xanh sắc nét.', occurredAt: '2024-02-15T15:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },

  // ===================== MIỀN TRUNG & TÂY NGUYÊN =====================
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Lành',
      email: 'gom.thanhha@vcraft.vn'
    },
    profile: {
      slug: 'lang-gom-dat-nung-thanh-ha-hoi-an',
      workshopName: 'Xưởng Gốm Đất Nung Thanh Hà Hội An',
      story: 'Nằm bên sông Thu Bồn hơn 500 năm, làng gốm Thanh Hà nổi tiếng với dòng gốm đất nung mộc không tráng men màu đỏ gạch ấm áp. Đôi chân nghệ nhân xoay bàn gốm gỗ nhịp nhàng, đôi tay chuốt nên những bình hoa, đèn lồng đất nung mộc mạc đậm chất phố Hội.',
      address: 'Khối phố Nam Diêu, phường Thanh Hà, TP. Hội An, Quảng Nam',
      latitude: 15.8772,
      longitude: 108.3014,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456201',
      coverImage: '/images/heritage/villages/thanh-ha-pottery.webp',
      galleryImages: ['/images/heritage/pottery-hands.webp', '/images/heritage/pottery-kiln.webp'],
      certificateImage: '/images/heritage/villages/thanh-ha-pottery.webp'
    },
    products: [
      {
        slug: 'den-long-dat-nung-duc-lo-gom-thanh-ha',
        name: 'Đèn Lồng Đất Nung Đục Lỗ Hoa Văn Gốm Thanh Hà',
        category: 'Gốm sứ',
        description: 'Đèn đất nung màu đỏ nâu tự nhiên của phù sa sông Thu Bồn, khắc thủng hoa văn hoa cúc tạo ánh sáng ấm áp huyền ảo cho sân vườn và phòng trà.',
        price: 680000,
        inventory: 16,
        heroImage: '/images/heritage/villages/thanh-ha-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-kiln.webp', alt: 'Nung gốm đất đỏ tại lò Thanh Hà' }
        ],
        steps: [
          { title: 'Nhào đất sét nâu sông Thu Bồn', description: 'Đất sét phù sa được làm sạch, nhào dẻo mịn không pha hóa chất.', occurredAt: '2024-02-06T08:00:00.000Z', imagePath: '/images/heritage/tho-ha-pottery.webp' },
          { title: 'Chuốt dáng trên bàn xoay đạp chân và trổ hoa văn', description: 'Chuốt bầu đèn tròn đều, đợi se đất rồi dùng dao trúc trổ hoa văn thông thoáng.', occurredAt: '2024-02-09T10:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Nung củi lò úp truyền thống', description: 'Nung trong lò gạch truyền thống tạo sắc đỏ cam đặc trưng của gốm Thanh Hà.', occurredAt: '2024-02-13T15:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Huỳnh Văn Ba',
      email: 'denlong.hoian@vcraft.vn'
    },
    profile: {
      slug: 'lang-den-long-truyen-thong-hoi-an',
      workshopName: 'Xưởng Đèn Lồng Thủ Công Phố Cổ Hội An',
      story: 'Nghề làm đèn lồng Hội An hơn 400 năm tuổi đã thắp sáng linh hồn di sản phố cổ mỗi đêm rằm. Khung tre già ngâm nước muối chống mối mọt uốn cong mềm mại, bọc lụa gấm tơ tằm rực rỡ sắc màu truyền thống.',
      address: 'Phường Minh An, TP. Hội An, Quảng Nam',
      latitude: 15.8801,
      longitude: 108.3380,
      isOpen: 1,
      visitingHours: '08:30 - 20:00 (Hằng ngày)',
      categories: 'Đèn lồng, Mây tre đan',
      phone: '0913456202',
      coverImage: '/images/heritage/villages/hoi-an-lantern.webp',
      galleryImages: ['/images/heritage/rattan-wall.webp', '/images/heritage/bamboo-weaving.webp'],
      certificateImage: '/images/heritage/villages/hoi-an-lantern.webp'
    },
    products: [
      {
        slug: 'den-long-khung-tre-boc-lua-gam-hoi-an',
        name: 'Đèn Lồng Khung Tre Bọc Lụa Gấm Hoa Sen Hội An',
        category: 'Đèn lồng',
        description: 'Đèn lồng dáng tỏi cổ điển xếp gọn tiện lợi, nan tre già xử lý chống mọt bọc lụa gấm tơ tằm vàng rực và tua rua kết tay.',
        price: 450000,
        inventory: 30,
        heroImage: '/images/heritage/villages/hoi-an-lantern.webp',
        images: [
          { path: '/images/heritage/bamboo-weaving.webp', alt: 'Vót nan tre dựng khung đèn lồng Hội An' }
        ],
        steps: [
          { title: 'Ngâm muối và vót nan tre già', description: 'Tre già được ngâm nước muối 10 ngày, phơi khô rồi chẻ vót nan dẻo đều.', occurredAt: '2024-02-07T08:30:00.000Z', imagePath: '/images/heritage/bamboo-weaving.webp' },
          { title: 'Dựng khung đèn gắn vòng gỗ', description: 'Gắn 12 nan tre vào hai vòng gỗ tiện tròn, buộc dây dù định hình dáng đèn.', occurredAt: '2024-02-09T11:00:00.000Z', imagePath: '/images/heritage/rattan-master.webp' },
          { title: 'Căng dán lụa gấm và kết tua rua', description: 'Căng đều vải lụa gấm lên từng múi đèn, cắt mép gọn và gắn chuôi tua rua.', occurredAt: '2024-02-11T15:00:00.000Z', imagePath: '/images/heritage/rattan-wall.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Huỳnh Sướng',
      email: 'moc.kimbong@vcraft.vn'
    },
    profile: {
      slug: 'lang-moc-my-nghe-kim-bong-hoi-an',
      workshopName: 'Xưởng Mộc Mỹ Nghệ Cổ Truyền Kim Bồng',
      story: 'Làng mộc Kim Bồng hình thành từ thế kỷ XVI, từng đóng góp bàn tay tài hoa dựng nên những ngôi nhà cổ Hội An và cung điện kinh thành Huế. Xưởng chuyên điêu khắc tượng gỗ, phù điêu và đồ nội thất chạm trổ tinh xảo.',
      address: 'Xã Cẩm Kim, TP. Hội An, Quảng Nam',
      latitude: 15.8744,
      longitude: 108.3164,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Đồ gỗ mỹ nghệ, Chạm khắc',
      phone: '0913456203',
      coverImage: '/images/heritage/villages/kim-bong-woodcraft.webp',
      galleryImages: ['/images/heritage/bamboo-craftsman.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/villages/kim-bong-woodcraft.webp'
    },
    products: [
      {
        slug: 'tuong-go-mit-cham-khac-thu-cong-kim-bong',
        name: 'Tượng Gỗ Mít Chạm Khắc Ngư Ông Cổ Truyền Kim Bồng',
        category: 'Đồ gỗ mỹ nghệ',
        description: 'Tạc thủ công nguyên khối từ gỗ mít già xứ Quảng có hương thơm dịu nhẹ, đường đục phóng khoáng biểu đạt thần thái an nhiên.',
        price: 3150000,
        inventory: 4,
        heroImage: '/images/heritage/villages/kim-bong-woodcraft.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Không gian trưng bày mộc Kim Bồng' }
        ],
        steps: [
          { title: 'Chọn lõi gỗ mít già và phác khối', description: 'Chọn thân gỗ mít vàng óng không nứt, cưa phác hình dáng tổng thể.', occurredAt: '2024-01-26T08:00:00.000Z', imagePath: '/images/heritage/bamboo-craftsman.webp' },
          { title: 'Chạm khắc chi tiết và thổi hồn thần thái', description: 'Nghệ nhân dùng đục sắc tạo nếp áo, gương mặt và đường nét uyển chuyển.', occurredAt: '2024-02-04T10:30:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Đánh mịn và phủ dầu bảo vệ gỗ tự nhiên', description: 'Chà nhám mịn nhiều cấp và lau dầu thảo mộc giữ vân gỗ ấm đẹp.', occurredAt: '2024-02-11T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Việt Minh',
      email: 'da.nonnuoc@vcraft.vn'
    },
    profile: {
      slug: 'lang-da-my-nghe-non-nuoc-da-nang',
      workshopName: 'Xưởng Điêu Khắc Đá Mỹ Nghệ Non Nước',
      story: 'Nằm dưới chân danh thắng Ngũ Hành Sơn từ thế kỷ XVII, làng đá mỹ nghệ Non Nước đã được ghi danh Di sản văn hóa phi vật thể quốc gia. Từ những khối đá cẩm thạch thô ráp, nghệ nhân tạc nên tượng nghệ thuật, bình đá và đồ trang trí đầy tinh tế.',
      address: 'Phường Hòa Hải, quận Ngũ Hành Sơn, Đà Nẵng',
      latitude: 16.0025,
      longitude: 108.2636,
      isOpen: 1,
      visitingHours: '08:00 - 18:00 (Hằng ngày)',
      categories: 'Điêu khắc đá, Mỹ nghệ',
      phone: '0913456204',
      coverImage: '/images/heritage/villages/non-nuoc-stone.webp',
      galleryImages: ['/images/heritage/pottery-hands.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/villages/non-nuoc-stone.webp'
    },
    products: [
      {
        slug: 'bo-am-chen-da-cam-thach-non-nuoc',
        name: 'Bộ Ấm Chén Đá Cẩm Thạch Xanh Ngọc Non Nước',
        category: 'Điêu khắc đá',
        description: 'Tiện và mài bóng thủ công từ khối đá cẩm thạch tự nhiên vân mây xanh ngọc, giữ nhiệt êm dịu và mang vẻ đẹp trường tồn.',
        price: 2650000,
        inventory: 7,
        heroImage: '/images/heritage/villages/non-nuoc-stone.webp',
        images: [
          { path: '/images/heritage/pottery-hands.webp', alt: 'Chế tác đá mỹ nghệ Non Nước' }
        ],
        steps: [
          { title: 'Tuyển khối đá cẩm thạch không vết rạn', description: 'Kiểm tra vân đá và độ đặc chắc để đảm bảo độ bền khi tiện mỏng.', occurredAt: '2024-02-01T08:00:00.000Z', imagePath: '/images/heritage/vintage-pottery.webp' },
          { title: 'Tạo dáng và khoét lòng ấm chén', description: 'Tiện dáng cân đối, khoét lòng đều thành và gọt vòi ấm chuẩn dòng nước.', occurredAt: '2024-02-07T11:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Mài nước nhiều cấp làm nổi vân ngọc', description: 'Mài bóng thủ công dưới nước tạo bề mặt láng mịn mát tay tự nhiên.', occurredAt: '2024-02-13T15:00:00.000Z', imagePath: '/images/heritage/rattan-display.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Lê Thị Lài',
      email: 'non.tayho@vcraft.vn'
    },
    profile: {
      slug: 'lang-non-bai-tho-tay-ho-hue',
      workshopName: 'Xưởng Nón Bài Thơ Tây Hồ Xứ Huế',
      story: 'Làng Tây Hồ bên dòng sông Như Ý là quê hương của chiếc nón bài thơ trứ danh đất cố đô. Giữa hai lớp lá nón trắng mỏng được ép khéo léo hình cầu Trường Tiền, chùa Thiên Mụ và những vần thơ Huế chỉ hiện lên khi soi dưới ánh mặt trời.',
      address: 'Thôn Tây Hồ, xã Phú Hồ, huyện Phú Vang, Thừa Thiên Huế',
      latitude: 16.4731,
      longitude: 107.6589,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Nón lá, Thủ công truyền thống',
      phone: '0913456205',
      coverImage: '/images/heritage/villages/tay-ho-poem-hat.webp',
      galleryImages: ['/images/heritage/basket-artisan.webp', '/images/heritage/bamboo-weaving.webp'],
      certificateImage: '/images/heritage/villages/tay-ho-poem-hat.webp'
    },
    products: [
      {
        slug: 'non-bai-tho-tay-ho-ep-hoa-sen-hue',
        name: 'Nón Bài Thơ Tây Hồ Ép Cầu Trường Tiền & Thơ Huế',
        category: 'Nón lá',
        description: 'Nón bài thơ chính gốc Tây Hồ với 16 vành tre mỏng nhẹ, ép hình cầu Trường Tiền và câu thơ cổ giữa hai lớp lá non, chằm tay tinh tế.',
        price: 380000,
        inventory: 28,
        heroImage: '/images/heritage/villages/tay-ho-poem-hat.webp',
        images: [
          { path: '/images/heritage/rattan-master.webp', alt: 'Chằm nón bài thơ xứ Huế' }
        ],
        steps: [
          { title: 'Xử lý lá nón trắng non và vót vành mảnh', description: 'Lá non được sấy nhẹ, ủi phẳng và chọn lọc từng tàu đều màu trắng ngà.', occurredAt: '2024-02-08T08:00:00.000Z', imagePath: '/images/heritage/basket-artisan.webp' },
          { title: 'Cắt dán bài thơ và hình danh thắng Huế', description: 'Đặt giấy cắt hình cầu Trường Tiền cùng câu thơ vào giữa hai lớp lá trên khuôn.', occurredAt: '2024-02-10T10:30:00.000Z', imagePath: '/images/heritage/bamboo-weaving.webp' },
          { title: 'Chằm mũi nhặt và phết dầu thông', description: 'Khâu đều tay bằng sợi cước mảnh, hoàn thiện đỉnh nón và quét dầu bóng nhẹ.', occurredAt: '2024-02-12T15:00:00.000Z', imagePath: '/images/heritage/rattan-master.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Văn Sính',
      email: 'dong.phuongduc@vcraft.vn'
    },
    profile: {
      slug: 'lang-duc-dong-phuong-duc-hue',
      workshopName: 'Xưởng Đúc Đồng Cung Đình Phường Đúc Huế',
      story: 'Hơn 400 năm bên bờ nam sông Hương, Phường Đúc từng là nơi chế tác Cửu Đỉnh, đại hồng chung chùa Thiên Mụ và đồ tế khí hoàng cung nhà Nguyễn. Nghệ nhân giữ trọn bí quyết pha hợp kim đồng cho âm thanh vang xa và hoa văn cung đình trang nhã.',
      address: 'Đường Bùi Thị Xuân, phường Phường Đúc, TP. Huế, Thừa Thiên Huế',
      latitude: 16.4533,
      longitude: 107.5681,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Thứ 2 - Chủ Nhật)',
      categories: 'Đúc đồng, Mỹ nghệ',
      phone: '0913456206',
      coverImage: '/images/heritage/villages/phuong-duc-bronze.webp',
      galleryImages: ['/images/heritage/pottery-kiln.webp', '/images/heritage/lacquerware.webp'],
      certificateImage: '/images/heritage/villages/phuong-duc-bronze.webp'
    },
    products: [
      {
        slug: 'lu-huong-dong-xong-tram-phuong-duc-hue',
        name: 'Lư Đồng Xông Trầm Hoa Văn Cung Đình Phường Đúc',
        category: 'Đúc đồng',
        description: 'Lư xông trầm đúc thủ công theo dáng đỉnh cổ Huế, nắp chạm lộng mây rồng thoát khói trầm mềm mại, chất đồng vàng ánh nâu trầm ấm.',
        price: 2350000,
        inventory: 8,
        heroImage: '/images/heritage/villages/phuong-duc-bronze.webp',
        images: [
          { path: '/images/heritage/vintage-pottery.webp', alt: 'Lư đồng xông trầm Phường Đúc' }
        ],
        steps: [
          { title: 'Tạo khuôn đất sét pha trấu và cát sông Hương', description: 'Đắp khuôn âm dương chuẩn xác, khắc họa tiết mây hóa rồng cung đình.', occurredAt: '2024-01-29T08:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Nấu đồng hợp kim truyền thống và rót khuôn', description: 'Pha tỷ lệ đồng – thiếc gia truyền để sản phẩm mịn bề mặt và bền màu.', occurredAt: '2024-02-05T10:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' },
          { title: 'Chạm nguội và tạo màu đồng hun cổ', description: 'Mài giũa tỉ mỉ, đục thoáng lỗ thoát trầm và hoàn thiện màu đồng cổ.', occurredAt: '2024-02-12T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Võ Văn Dinh',
      email: 'maytre.baola@vcraft.vn'
    },
    profile: {
      slug: 'lang-may-tre-dan-bao-la-hue',
      workshopName: 'Hợp Tác Xã Mây Tre Đan Bao La Huế',
      story: 'Làng đan lát Bao La hơn 600 năm tuổi bên phá Tam Giang nổi tiếng với kỹ thuật vót nan tre mịn mượt và kiểu đan mắt cáo, đan hoa mai uốn lượn mềm mại. Ngày nay Bao La kết hợp tinh hoa truyền thống vào các mẫu đèn tre, khay trà đương đại.',
      address: 'Thôn Bao La, xã Quảng Phú, huyện Quảng Điền, Thừa Thiên Huế',
      latitude: 16.5644,
      longitude: 107.5308,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Mây tre đan, Thủ công mỹ nghệ',
      phone: '0913456207',
      coverImage: '/images/heritage/rattan-master.webp',
      galleryImages: ['/images/heritage/bamboo-weaving.webp', '/images/heritage/rattan-display.webp'],
      certificateImage: '/images/heritage/phu-vinh-rattan.webp'
    },
    products: [
      {
        slug: 'den-tre-dan-mat-cao-nghe-thuat-bao-la',
        name: 'Đèn Thả Tre Đan Mắt Cáo Nghệ Thuật Bao La',
        category: 'Mây tre đan',
        description: 'Chao đèn thả trần đan thủ công từ tre già hun khói tự nhiên chống mối mọt, tạo hiệu ứng bóng nan tre ấm cúng cho không gian kiến trúc.',
        price: 890000,
        inventory: 15,
        heroImage: '/images/heritage/rattan-master.webp',
        images: [
          { path: '/images/heritage/bamboo-weaving.webp', alt: 'Kỹ thuật đan nan tre tinh xảo Bao La' },
          { path: '/images/heritage/rattan-display.webp', alt: 'Sản phẩm mây tre mỹ nghệ Bao La' }
        ],
        steps: [
          { title: 'Tuyển tre già và xử lý hun khói tự nhiên', description: 'Tre già chặt đúng mùa được ngâm nước, phơi nắng và hun khói tạo màu hổ phách.', occurredAt: '2024-02-04T08:00:00.000Z', imagePath: '/images/heritage/bamboo-craftsman.webp' },
          { title: 'Chẻ vót nan mảnh và đan dáng chao đèn', description: 'Đan mắt cáo thủ công đều tay tạo đường cong mềm mại không biến dạng.', occurredAt: '2024-02-08T10:30:00.000Z', imagePath: '/images/heritage/bamboo-weaving.webp' },
          { title: 'Cáp vành mây và phủ dầu bảo vệ', description: 'Viền miệng đèn bằng dây mây cật chắc chắn và phủ dầu thực vật chống ẩm.', occurredAt: '2024-02-12T15:00:00.000Z', imagePath: '/images/heritage/rattan-master.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Đàng Thị Phan',
      email: 'gom.bautruc@vcraft.vn'
    },
    profile: {
      slug: 'lang-gom-cham-bau-truc-ninh-thuan',
      workshopName: 'Xưởng Gốm Chăm Cổ Truyền Bàu Trúc',
      story: 'Bàu Trúc là một trong những làng gốm cổ nhất Đông Nam Á, được UNESCO ghi danh Di sản văn hóa phi vật thể cần bảo vệ khẩn cấp. Người phụ nữ Chăm không dùng bàn xoay mà bước giật lùi quanh khối đất để nặn gốm bằng tay và nung lộ thiên bằng rơm củi tạo vết loang màu độc bản.',
      address: 'Khu phố Bàu Trúc, thị trấn Phước Dân, huyện Ninh Phước, Ninh Thuận',
      latitude: 11.5514,
      longitude: 108.9267,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Hằng ngày)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456208',
      coverImage: '/images/heritage/villages/bau-truc-pottery.webp',
      galleryImages: ['/images/heritage/pottery-hands.webp', '/images/heritage/tho-ha-pottery.webp'],
      certificateImage: '/images/heritage/villages/bau-truc-pottery.webp'
    },
    products: [
      {
        slug: 'binh-gom-cham-nan-tay-bau-truc',
        name: 'Bình Gốm Chăm Nặn Tay Hoa Văn Sóng Nước Bàu Trúc',
        category: 'Gốm sứ',
        description: 'Tác phẩm độc bản nặn tay hoàn toàn không dùng bàn xoay, khắc hoa văn sóng nước bằng vỏ sò và nung lộ thiên bằng rơm củi tạo sắc đỏ đen hỏa biến tự nhiên.',
        price: 1550000,
        inventory: 9,
        heroImage: '/images/heritage/villages/bau-truc-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-hands.webp', alt: 'Nghệ nhân Chăm nặn tay gốm Bàu Trúc' }
        ],
        steps: [
          { title: 'Trộn đất sét sông Quao với cát mịn', description: 'Pha đất sét dẻo với cát mịn theo tỷ lệ bí truyền giúp gốm chịu nhiệt khi nung lộ thiên.', occurredAt: '2024-02-05T08:00:00.000Z', imagePath: '/images/heritage/tho-ha-pottery.webp' },
          { title: 'Nặn tay đi giật lùi và chải vân vỏ sò', description: 'Nghệ nhân vừa đi vòng quanh bàn kê vừa vuốt dáng bình, dùng vỏ sò khắc họa tiết Chăm.', occurredAt: '2024-02-09T09:30:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Nung lộ thiên rơm củi và phun nước dầu thị', description: 'Nung ngoài trời rồi vẩy nước nấu từ hạt cây thị tạo sắc loang nâu đen đặc trưng.', occurredAt: '2024-02-14T16:00:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Thuận Thị Trụ',
      email: 'thocam.mynghiep@vcraft.vn'
    },
    profile: {
      slug: 'lang-det-tho-cam-my-nghiep-ninh-thuan',
      workshopName: 'Xưởng Dệt Thổ Cẩm Chăm Mỹ Nghiệp',
      story: 'Làng dệt Mỹ Nghiệp lưu giữ kỹ thuật dệt thổ cẩm trên khung dệt dài truyền thống của đồng bào Chăm từ thế kỷ XVII. Các hoa văn thần Shiva, rồng trời, hoa mai và chân chó được tạo nên bằng trí nhớ và đôi tay khéo léo với sắc màu rực rỡ.',
      address: 'Khu phố Mỹ Nghiệp, thị trấn Phước Dân, huyện Ninh Phước, Ninh Thuận',
      latitude: 11.5586,
      longitude: 108.9211,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Hằng ngày)',
      categories: 'Dệt thổ cẩm, Dệt thủ công',
      phone: '0913456209',
      coverImage: '/images/heritage/villages/my-nghiep-brocade.webp',
      galleryImages: ['/images/heritage/loom-detail.webp', '/images/heritage/textile-shop.webp'],
      certificateImage: '/images/heritage/villages/my-nghiep-brocade.webp'
    },
    products: [
      {
        slug: 'khan-tho-cam-det-tay-hoa-van-cham-my-nghiep',
        name: 'Khăn Choàng Thổ Cẩm Dệt Tay Hoa Văn Chăm Mỹ Nghiệp',
        category: 'Dệt thổ cẩm',
        description: 'Khăn thổ cẩm sợi bông tự nhiên dệt tay trên khung gỗ dài cổ truyền, hoa văn hình học Chăm nổi bật hai mặt, mềm mại và bền màu.',
        price: 720000,
        inventory: 17,
        heroImage: '/images/heritage/villages/my-nghiep-brocade.webp',
        images: [
          { path: '/images/heritage/loom-detail.webp', alt: 'Dệt thổ cẩm trên khung gỗ Mỹ Nghiệp' }
        ],
        steps: [
          { title: 'Kéo sợi bông và nhuộm màu thảo mộc', description: 'Sợi bông tự nhiên được nhuộm từ vỏ cây, lá rừng tạo sắc đỏ, vàng, chàm ấm áp.', occurredAt: '2024-02-06T08:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Dệt hoa văn trên khung dệt dài Chăm', description: 'Nghệ nhân gài thanh gỗ tạo hoa văn cổ truyền Chăm tỉ mỉ qua từng đường thoi.', occurredAt: '2024-02-11T10:00:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Se tua viền và kiểm định chất lượng', description: 'Tết tua đầu khăn chắc chắn, là phẳng và đóng gói bảo quản.', occurredAt: '2024-02-15T14:30:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân H\'Yam Bkrông',
      email: 'thocam.tongbong@vcraft.vn'
    },
    profile: {
      slug: 'lang-det-tho-cam-tong-bong-dak-lak',
      workshopName: 'Hợp Tác Xã Dệt Thổ Cẩm Tơng Bông Đắk Lắk',
      story: 'Buôn Tơng Bông là điểm sáng gìn giữ nghề dệt thổ cẩm truyền thống của người Ê Đê giữa đại ngàn Tây Nguyên. Trên khung dệt dây lưng mộc mạc, các nghệ nhân dệt nên nền đen huyền điểm xuyết sắc đỏ, vàng, trắng cùng họa tiết cồng chiêng, nhà dài.',
      address: 'Buôn Tơng Bông, xã Ea Kao, TP. Buôn Ma Thuột, Đắk Lắk',
      latitude: 12.6414,
      longitude: 108.0197,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Dệt thổ cẩm, Dệt thủ công',
      phone: '0913456210',
      coverImage: '/images/heritage/villages/tong-bong-brocade.webp',
      galleryImages: ['/images/heritage/loom-artisan.webp', '/images/heritage/textile-shop.webp'],
      certificateImage: '/images/heritage/villages/tong-bong-brocade.webp'
    },
    products: [
      {
        slug: 'khan-tho-cam-e-de-det-tay-tong-bong',
        name: 'Khăn Thổ Cẩm Ê Đê Hoa Văn Cồng Chiêng Tơng Bông',
        category: 'Dệt thổ cẩm',
        description: 'Khăn thổ cẩm dệt tay trên khung dệt dây lưng truyền thống của người Ê Đê, phối màu đen – đỏ – vàng đặc trưng đại ngàn Tây Nguyên.',
        price: 750000,
        inventory: 16,
        heroImage: '/images/heritage/villages/tong-bong-brocade.webp',
        images: [
          { path: '/images/heritage/loom-artisan.webp', alt: 'Dệt thổ cẩm Ê Đê buôn Tơng Bông' }
        ],
        steps: [
          { title: 'Kéo sợi bông và nhuộm màu vỏ cây rừng', description: 'Sợi bông được nhuộm từ rễ cây, lá rừng tạo sắc đen chàm và đỏ đất bền màu.', occurredAt: '2024-02-04T08:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Căng khung dệt dây lưng và cài hoa văn ktêh', description: 'Nghệ nhân căng sợi bằng chính thắt lưng, tỉ mỉ đan từng dải hoa văn Ê Đê cổ.', occurredAt: '2024-02-10T10:30:00.000Z', imagePath: '/images/heritage/loom-detail.webp' },
          { title: 'Hoàn thiện tua viền và kiểm tra độ bền sợi', description: 'Tết tua đầu khăn chắc chắn, hoàn thiện thành phẩm mang đậm hơi thở Tây Nguyên.', occurredAt: '2024-02-15T14:30:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },

  // ===================== MIỀN NAM =====================
  {
    user: {
      fullName: 'Nghệ nhân Trương Quan Tịnh',
      email: 'sonmai.tuongbinhhiep@vcraft.vn'
    },
    profile: {
      slug: 'lang-son-mai-tuong-binh-hiep-binh-duong',
      workshopName: 'Xưởng Sơn Mài Nghệ Thuật Tương Bình Hiệp',
      story: 'Làng sơn mài Tương Bình Hiệp hình thành hơn 250 năm là niềm tự hào mỹ nghệ vùng đất Thủ Dầu Một, được công nhận Di sản văn hóa phi vật thể quốc gia. Kết hợp sơn ta Nam Vang, khảm ốc, vẽ vàng và đắp nổi tạo nên những bức tranh sơn mài lộng lẫy.',
      address: 'Phường Tương Bình Hiệp, TP. Thủ Dầu Một, Bình Dương',
      latitude: 11.0156,
      longitude: 106.6431,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Sơn mài, Mỹ nghệ',
      phone: '0913456301',
      coverImage: '/images/heritage/lacquerware.webp',
      galleryImages: ['/images/heritage/rattan-display.webp', '/images/heritage/vintage-pottery.webp'],
      certificateImage: '/images/heritage/lacquerware.webp'
    },
    products: [
      {
        slug: 'tranh-son-mai-phong-canh-nam-bo-tuong-binh-hiep',
        name: 'Tranh Sơn Mài Phong Cảnh Bến Sông Nam Bộ Tương Bình Hiệp',
        category: 'Sơn mài',
        description: 'Tranh sơn mài thủ công trải qua 25 công đoạn, kết hợp vỏ trứng, bột vàng và sắc son truyền thống, mài phẳng bóng sâu đậm chất mỹ thuật đất Thủ.',
        price: 4800000,
        inventory: 4,
        heroImage: '/images/heritage/lacquerware.webp',
        images: [
          { path: '/images/heritage/rattan-display.webp', alt: 'Tranh sơn mài Tương Bình Hiệp' }
        ],
        steps: [
          { title: 'Làm vóc gỗ và phủ nhiều lớp sơn lót', description: 'Đánh vóc bằng đất sét trộn sơn sống, bó vải và ủ ẩm tự nhiên cho bề mặt bền chắc.', occurredAt: '2024-01-24T08:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' },
          { title: 'Vẽ màu, gắn vỏ trứng và dát vàng lá', description: 'Thể hiện cảnh sông nước miền Tây với nhiều lớp màu son, cánh gián và vàng lá.', occurredAt: '2024-02-04T10:30:00.000Z', imagePath: '/images/heritage/rattan-display.webp' },
          { title: 'Mài nước đá than và đánh bóng hoàn thiện', description: 'Mài từng lớp sơn dưới nước để lộ độ sâu màu sắc rực rỡ và độ bóng tự nhiên.', occurredAt: '2024-02-15T15:00:00.000Z', imagePath: '/images/heritage/lacquerware.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Lý Ngọc Minh',
      email: 'gom.laithieu@vcraft.vn'
    },
    profile: {
      slug: 'lang-gom-ve-tay-lai-thieu-binh-duong',
      workshopName: 'Xưởng Gốm Vẽ Tay Cổ Truyền Lái Thiêu',
      story: 'Làng gốm Lái Thiêu bên bờ sông Sài Gòn vang danh suốt hơn 150 năm với những chiếc tô con gà, chén đĩa hoa văn ngũ sắc gần gũi với ký ức bao thế hệ người Nam Bộ. Nét cọ phóng khoáng, màu men tươi sáng và độ bền cao là dấu ấn riêng của gốm Lái Thiêu.',
      address: 'Phường Lái Thiêu, TP. Thuận An, Bình Dương',
      latitude: 10.9036,
      longitude: 106.7014,
      isOpen: 1,
      visitingHours: '08:00 - 17:30 (Hằng ngày)',
      categories: 'Gốm sứ, Mỹ nghệ',
      phone: '0913456302',
      coverImage: '/images/heritage/villages/lai-thieu-pottery.webp',
      galleryImages: ['/images/heritage/pottery-hands.webp', '/images/heritage/pottery-kiln.webp'],
      certificateImage: '/images/heritage/villages/lai-thieu-pottery.webp'
    },
    products: [
      {
        slug: 'bo-to-chen-gom-con-ga-ve-tay-lai-thieu',
        name: 'Bộ Tô Chén Gốm Con Gà Vẽ Tay Cổ Điển Lái Thiêu (6 Món)',
        category: 'Gốm sứ',
        description: 'Bộ tô chén gốm Lái Thiêu họa tiết con gà trống, bụi chuối và hoa mẫu đơn vẽ tay phóng khoáng, tráng men bóng an toàn thực phẩm.',
        price: 980000,
        inventory: 20,
        heroImage: '/images/heritage/villages/lai-thieu-pottery.webp',
        images: [
          { path: '/images/heritage/pottery-hands.webp', alt: 'Tạo hình và vẽ tay gốm Lái Thiêu' }
        ],
        steps: [
          { title: 'Lọc đất sét Bình Dương và tạo dáng tô chén', description: 'Đất sét địa phương lọc mịn, tạo hình dày dặn chắc tay chịu nhiệt tốt.', occurredAt: '2024-02-07T08:00:00.000Z', imagePath: '/images/heritage/pottery-hands.webp' },
          { title: 'Vẽ tay họa tiết con gà và hoa mẫu đơn', description: 'Thợ vẽ dùng bút lông chấm màu đỏ, xanh lá, đen vẽ nét dứt khoát đặc trưng Nam Bộ.', occurredAt: '2024-02-10T10:00:00.000Z', imagePath: '/images/heritage/vintage-pottery.webp' },
          { title: 'Phủ men trong và nung lò 1180°C', description: 'Nhúng men bóng bảo vệ màu vẽ và nung chín già cho gốm bền đẹp.', occurredAt: '2024-02-14T14:30:00.000Z', imagePath: '/images/heritage/pottery-kiln.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Văn Long',
      email: 'lua.tanchau@vcraft.vn'
    },
    profile: {
      slug: 'lang-lua-lanh-my-a-tan-chau-an-giang',
      workshopName: 'Xưởng Lụa Lãnh Mỹ A Tân Châu An Giang',
      story: 'Lãnh Mỹ A Tân Châu được tôn vinh là "Nữ hoàng tơ lụa" miền Tây Nam Bộ. Dệt 100% từ tơ tằm thượng hạng và nhuộm hàng chục lần bằng mủ trái mặc nưa tươi, phơi trên bãi cỏ suốt nhiều tuần để đạt sắc đen huyền bóng mượt như nhung.',
      address: 'Phường Long Châu, thị xã Tân Châu, An Giang',
      latitude: 10.8022,
      longitude: 105.2392,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Thứ 2 - Chủ Nhật)',
      categories: 'Lụa tơ tằm, Dệt thủ công',
      phone: '0913456303',
      coverImage: '/images/heritage/silk-yarn.webp',
      galleryImages: ['/images/heritage/loom-artisan.webp', '/images/heritage/textile-shop.webp'],
      certificateImage: '/images/heritage/loom-detail.webp'
    },
    products: [
      {
        slug: 'tam-lua-lanh-my-a-nhuom-mac-nua-tan-chau',
        name: 'Tấm Lụa Lãnh Mỹ A Nhuộm Trái Mặc Nưa Tân Châu',
        category: 'Lụa tơ tằm',
        description: 'Tuyệt phẩm lụa Lãnh Mỹ A màu đen tuyền bóng sâu hoàn toàn tự nhiên từ nhựa trái mặc nưa, mặc mát rượi mùa nắng và giữ ấm dịu mùa lạnh.',
        price: 3850000,
        inventory: 6,
        heroImage: '/images/heritage/silk-yarn.webp',
        images: [
          { path: '/images/heritage/loom-artisan.webp', alt: 'Dệt lụa tơ tằm Lãnh Mỹ A' }
        ],
        steps: [
          { title: 'Dệt lụa satin từ 100% sợi tơ tằm loại 1', description: 'Dệt kỹ thuật satin dày dặn giúp mặt lụa có độ rủ và bóng mịn đặc biệt.', occurredAt: '2024-01-20T08:00:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Nhuộm mủ trái mặc nưa tươi hơn 100 nước', description: 'Giã trái mặc nưa tươi lấy mủ, nhúng lụa và phơi nắng lặp lại liên tục suốt 45 ngày.', occurredAt: '2024-02-08T09:30:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Đập bóng thủ công bằng chày gỗ', description: 'Đập đều mặt lụa cho sợi tơ nén chặt, tỏa ánh đen huyền mượt mà như nhung.', occurredAt: '2024-02-18T15:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Nguyễn Thị Bé',
      email: 'chieu.dinhyen@vcraft.vn'
    },
    profile: {
      slug: 'lang-chieu-dinh-yen-dong-thap',
      workshopName: 'Xưởng Dệt Chiếu Truyền Thống Định Yên',
      story: 'Làng chiếu Định Yên hơn 100 năm tuổi bên bờ sông Hậu gắn liền với nét văn hóa "Chợ Ma" độc đáo miền Tây và đã được công nhận Di sản văn hóa phi vật thể quốc gia. Chiếu Định Yên đa dạng kiểu dệt từ chiếu bông, chiếu vảy ốc đến chiếu trơn bền đẹp.',
      address: 'Xã Định Yên, huyện Lấp Vò, Đồng Tháp',
      latitude: 10.2856,
      longitude: 105.5453,
      isOpen: 1,
      visitingHours: '07:30 - 17:00 (Hằng ngày)',
      categories: 'Dệt chiếu cói, Dệt thủ công',
      phone: '0913456304',
      coverImage: '/images/heritage/hoi-mat-weaving.webp',
      galleryImages: ['/images/heritage/rattan-wall.webp', '/images/heritage/loom-detail.webp'],
      certificateImage: '/images/heritage/hoi-mat-weaving.webp'
    },
    products: [
      {
        slug: 'chieu-bong-lac-det-tay-dinh-yen-dong-thap',
        name: 'Chiếu Bông Lác Vảy Ốc Dệt Tay Định Yên (1m6 x 2m)',
        category: 'Dệt chiếu cói',
        description: 'Chiếu lác miền Tây nhuộm màu rực rỡ dệt kiểu vảy ốc cầu kỳ, sợi lác dẻo mịn không xù, thoáng lưng và bền bỉ qua nhiều năm sử dụng.',
        price: 690000,
        inventory: 24,
        heroImage: '/images/heritage/hoi-mat-weaving.webp',
        images: [
          { path: '/images/heritage/rattan-wall.webp', alt: 'Chiếu lác hoa văn làng Định Yên' }
        ],
        steps: [
          { title: 'Chẻ sợi lác, nhuộm màu và phơi nắng sông Hậu', description: 'Sợi lác tươi chẻ đều, nhuộm các sắc đỏ, xanh, vàng rồi phơi khô dưới nắng miền Tây.', occurredAt: '2024-02-05T07:30:00.000Z', imagePath: '/images/heritage/hoi-mat-weaving.webp' },
          { title: 'Dệt hoa văn vảy ốc trên khung gỗ', description: 'Hai thợ dệt phối hợp nhịp nhàng luồn lác màu tạo họa tiết bông vảy ốc nổi bật.', occurredAt: '2024-02-09T10:00:00.000Z', imagePath: '/images/heritage/loom-detail.webp' },
          { title: 'Bẻ biên và phơi sương hoàn thiện', description: 'Cố định mép chiếu chắc chắn và kiểm tra từng sợi lác trước khi cuộn giao.', occurredAt: '2024-02-12T15:00:00.000Z', imagePath: '/images/heritage/rattan-wall.webp' }
        ]
      }
    ]
  },
  {
    user: {
      fullName: 'Nghệ nhân Lê Văn Tấn',
      email: 'khanran.longkhanh@vcraft.vn'
    },
    profile: {
      slug: 'lang-det-choang-long-khanh-dong-thap',
      workshopName: 'Xưởng Dệt Khăn Choàng Long Khánh Đồng Tháp',
      story: 'Cù lao Long Khánh bên dòng sông Tiền hơn 100 năm giữ lửa nghề dệt khăn rằn — biểu tượng mộc mạc, nghĩa tình của người dân Nam Bộ. Ngày nay làng nghề phát triển hàng chục mẫu khăn choàng bông tự nhiên mềm mịn, giữ nguyên họa tiết sọc ca-rô truyền thống.',
      address: 'Xã Long Khánh A, huyện Hồng Ngự, Đồng Tháp',
      latitude: 10.7783,
      longitude: 105.3311,
      isOpen: 1,
      visitingHours: '08:00 - 17:00 (Hằng ngày)',
      categories: 'Dệt thủ công, Thổ cẩm',
      phone: '0913456305',
      coverImage: '/images/heritage/villages/long-khanh-scarf.webp',
      galleryImages: ['/images/heritage/loom-artisan.webp', '/images/heritage/textile-shop.webp'],
      certificateImage: '/images/heritage/villages/long-khanh-scarf.webp'
    },
    products: [
      {
        slug: 'khan-ran-nam-bo-det-tay-cotton-long-khanh',
        name: 'Khăn Rằn Nam Bộ Sợi Bông Tự Nhiên Dệt Tay Long Khánh',
        category: 'Dệt thủ công',
        description: 'Khăn choàng rằn 100% sợi bông cotton thấm hút tốt, mềm mịn, họa tiết ca-rô trắng đen và nâu đất cổ điển kèm tua rua tết thủ công.',
        price: 220000,
        inventory: 45,
        heroImage: '/images/heritage/villages/long-khanh-scarf.webp',
        images: [
          { path: '/images/heritage/loom-artisan.webp', alt: 'Dệt khăn rằn truyền thống tại Long Khánh' }
        ],
        steps: [
          { title: 'Hồ sợi bông và nhuộm màu truyền thống', description: 'Sợi bông cotton được nấu hồ nhẹ cho bền sợi, nhuộm đen, nâu hoặc chàm.', occurredAt: '2024-02-08T08:00:00.000Z', imagePath: '/images/heritage/silk-yarn.webp' },
          { title: 'Mắc sợi dọc và dệt họa tiết sọc ca-rô', description: 'Dệt trên khung gỗ truyền thống tạo ô vuông ca-rô đều đẹp đặc trưng miền Tây.', occurredAt: '2024-02-11T10:30:00.000Z', imagePath: '/images/heritage/loom-artisan.webp' },
          { title: 'Cắt khăn và se tua thủ công', description: 'Cắt từng khổ khăn chuẩn và se tua hai đầu chắc chắn.', occurredAt: '2024-02-14T14:00:00.000Z', imagePath: '/images/heritage/textile-shop.webp' }
        ]
      }
    ]
  }
];

const EXTRA_HERITAGE_NEWS = [
  {
    title: 'Gốm Chu Đậu, Phù Lãng, Bàu Trúc: Hành Trình Ngàn Năm Của Đất Và Lửa Việt',
    slug: 'gom-chu-dau-phu-lang-bau-truc-hanh-trinh-ngan-nam-cua-dat-va-lua-viet',
    excerpt: 'Từ gốm hoa lam Chu Đậu, gốm men da lươn Phù Lãng đến gốm nặn tay Chăm Bàu Trúc, mỗi vùng đất Việt đều thổi vào đất sét một bản sắc riêng biệt.',
    body: '<p>Dọc theo chiều dài đất nước, nghề gốm truyền thống Việt Nam mang nhiều sắc thái phong phú: gốm hoa lam Chu Đậu thanh tao với men tro trấu trắng ngà, gốm Phù Lãng mộc mạc sắc nâu da lươn, gốm Thanh Hà đỏ gạch bên sông Thu Bồn và gốm Bàu Trúc nặn tay độc bản của đồng bào Chăm.</p><p>Mỗi sản phẩm gốm trên vCraft đều gắn liền với tọa độ làng nghề và nhật ký chế tác minh bạch, giúp người yêu thủ công hiểu sâu hơn giá trị của từng công đoạn tạo tác.</p>',
    coverImage: '/images/heritage/villages/chu-dau-pottery.webp',
    publishedAt: '2024-02-24 09:00:00'
  },
  {
    title: 'Từ Lụa Nha Xá Đến Lãnh Mỹ A Tân Châu: Sợi Tơ Việt Qua Ba Miền',
    slug: 'tu-lua-nha-xa-den-lanh-my-a-tan-chau-soi-to-viet-qua-ba-mien',
    excerpt: 'Khám phá những làng nghề dệt tơ lụa và thổ cẩm trứ danh từ Bắc vào Nam: Vạn Phúc, Nha Xá, Mỹ Nghiệp và huyền thoại Lãnh Mỹ A nhuộm trái mặc nưa.',
    body: '<p>Bên cạnh lụa Vạn Phúc ngàn năm tuổi, bản đồ dệt thủ công Việt Nam còn rực rỡ với lụa Nha Xá mềm mịn bên sông Hồng, thổ cẩm Chăm Mỹ Nghiệp giàu biểu tượng văn hóa và Lãnh Mỹ A Tân Châu đen tuyền bóng mượt nhờ hơn trăm nước nhuộm trái mặc nưa.</p><p>Bạn có thể tìm kiếm trực tiếp các xưởng dệt trên Bản đồ Làng nghề vCraft để ghé thăm và đặt chế tác riêng cùng nghệ nhân.</p>',
    coverImage: '/images/heritage/silk-yarn.webp',
    publishedAt: '2024-02-18 10:00:00'
  },
  {
    title: 'Sắc Màu Phố Hội & Cố Đô Huế: Đèn Lồng, Nón Bài Thơ Và Mây Tre Bao La',
    slug: 'sac-mau-pho-hoi-co-do-hue-den-long-non-bai-tho-may-tre-bao-la',
    excerpt: 'Miền Trung hội tụ những làng nghề tinh tế gắn liền với di sản văn hóa: đèn lồng Hội An, mộc Kim Bồng, đá Non Nước, nón bài thơ Tây Hồ và mây tre Bao La.',
    body: '<p>Ghé thăm dải đất miền Trung, du khách không thể bỏ qua tiếng đục gỗ rộn ràng ở Kim Bồng, sắc lụa rực rỡ tại các xưởng đèn lồng Hội An, nét thơ ẩn hiện trên nón Tây Hồ hay kỹ thuật đan nan tinh xảo của làng Bao La xứ Huế.</p><p>Tất cả các làng nghề tiêu biểu miền Trung nay đã được định vị đầy đủ trên bản đồ tương tác của vCraft.</p>',
    coverImage: '/images/heritage/villages/hoi-an-lantern.webp',
    publishedAt: '2024-02-12 08:30:00'
  },
  {
    title: 'Hồn Thủ Công Nam Bộ: Sơn Mài Tương Bình Hiệp, Gốm Lái Thiêu Và Chiếu Định Yên',
    slug: 'hon-thu-cong-nam-bo-son-mai-tuong-binh-hiep-gom-lai-thieu-chieu-dinh-yen',
    excerpt: 'Khám phá tinh hoa làng nghề phương Nam với tranh sơn mài đất Thủ, tô con gà Lái Thiêu, chiếu lác Định Yên và khăn rằn Long Khánh.',
    body: '<p>Vùng đất phương Nam ghi dấu ấn bằng những làng nghề vừa giàu tính nghệ thuật vừa gắn bó mật thiết với đời sống sông nước: từ sơn mài Tương Bình Hiệp sang trọng, gốm vẽ tay Lái Thiêu phóng khoáng đến chiếu Định Yên và khăn rằn Long Khánh nghĩa tình.</p><p>vCraft kết nối trực tiếp các nghệ nhân Nam Bộ đến cộng đồng yêu thủ công trên toàn quốc.</p>',
    coverImage: '/images/heritage/hoi-mat-weaving.webp',
    publishedAt: '2024-02-05 09:15:00'
  }
];

module.exports = {
  VIETNAM_CRAFT_VILLAGES,
  EXTRA_HERITAGE_NEWS
};
